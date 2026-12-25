#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <commdlg.h>
#include <dwmapi.h>
#include <string>
#include <atomic>
#include "WebView2.h"
#include "guid.inc"
using std::wstring;
static HWND root;
static ICoreWebView2* view;
static ICoreWebView2Controller* ctl;
static ICoreWebView2Environment* engine;
static const wchar_t* entry=L"https://mainstage.invalid/index.html";
static const wchar_t* links[]={
#include "links.inc"
};
constexpr UINT ERROR_MSG=WM_APP+11, SAVE_MSG=WM_APP+12;
static bool fullscreen=false;
static WINDOWPLACEMENT saved={sizeof(WINDOWPLACEMENT)};
static LONG_PTR normalStyle;
static HBRUSH bg;
template<class I,class T,class U> struct Callback final:I{
  volatile LONG refs=1;
  HRESULT(*fn)(T,U);
  Callback(HRESULT(*f)(T,U)):fn(f){}
  HRESULT STDMETHODCALLTYPE QueryInterface(REFIID id,void** p) override{
    if(!p)return E_POINTER;
    *p=nullptr;
    if(id!=IID_IUnknown && id!=__uuidof(I))return E_NOINTERFACE;
    *p=static_cast<I*>(this);AddRef();return S_OK;
  }
  ULONG STDMETHODCALLTYPE AddRef() override {return InterlockedIncrement(&refs);}
  ULONG STDMETHODCALLTYPE Release() override{auto n=InterlockedDecrement(&refs);if(!n)delete this;return n;}
  HRESULT STDMETHODCALLTYPE Invoke(T a,U b) override{return fn(a,b);}
};
template<class I,class T,class U,class F> HRESULT bindEvent(HRESULT(*fn)(T,U),F reg){
  auto h=new Callback<I,T,U>(fn);HRESULT hr=reg(h);h->Release();return hr;
}
static void fail(HRESULT why){if(root)PostMessageW(root,ERROR_MSG,(DWORD)why,0);}
static void resize(){
  if(ctl && root && !IsIconic(root)){
    RECT rc;GetClientRect(root,&rc);ctl->put_Bounds(rc);
  }
}
static HRESULT fullChanged(ICoreWebView2* v,IUnknown*){
 BOOL yes=FALSE;if(!root||FAILED(v->get_ContainsFullScreenElement(&yes))||fullscreen==!!yes)return S_OK;
 fullscreen=yes;
 if(yes){
   GetWindowPlacement(root,&saved);normalStyle=GetWindowLongPtrW(root,GWL_STYLE);
   MONITORINFO m={sizeof(m)};GetMonitorInfoW(MonitorFromWindow(root,MONITOR_DEFAULTTONEAREST),&m);
   RECT r=m.rcMonitor;
   SetWindowLongPtrW(root,GWL_STYLE,normalStyle&~(WS_OVERLAPPEDWINDOW|WS_MAXIMIZE));
   SetWindowPos(root,HWND_TOP,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_FRAMECHANGED|SWP_NOOWNERZORDER);
 }else{
   SetWindowLongPtrW(root,GWL_STYLE,normalStyle);SetWindowPlacement(root,&saved);
   SetWindowPos(root,nullptr,0,0,0,0,SWP_NOMOVE|SWP_NOSIZE|SWP_NOZORDER|SWP_FRAMECHANGED);
 }
 resize();return S_OK;
}
#include "pult.inc"
#include "bridge.inc"
static HRESULT serve(ICoreWebView2*,ICoreWebView2WebResourceRequestedEventArgs* a){
 ICoreWebView2WebResourceRequest* req=nullptr;
 if(FAILED(a->get_Request(&req)))return E_FAIL;
 LPWSTR uri=nullptr;req->get_Uri(&uri);req->Release();
 bool media=uri&&!track.empty()&&!id.empty()&&wstring(uri)==L"https://mainstage.invalid/audio/"+id;
 bool found=uri&&!wcscmp(uri,entry);CoTaskMemFree(uri);
 IStream* bytes=nullptr;
 if(media)found=SUCCEEDED(SHCreateStreamOnFileEx(track.c_str(),STGM_READ|STGM_SHARE_DENY_WRITE,0,FALSE,nullptr,&bytes));
 else if(found){
   HRSRC res=FindResourceW(NULL,MAKEINTRESOURCEW(201),RT_RCDATA);
   if(res)bytes=SHCreateMemStream((const BYTE*)LockResource(LoadResource(NULL,res)),SizeofResource(NULL,res));
   if(!bytes){fail(E_FAIL);return E_FAIL;}
 }
 ICoreWebView2WebResourceResponse* response=nullptr;
 HRESULT hr=engine->CreateWebResourceResponse(bytes,found?200:404,found?L"OK":L"Not Found",media?L"Content-Type: application/octet-stream\r\nCache-Control: no-store":L"Content-Type: text/html; charset=utf-8\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff",&response);
 if(bytes)bytes->Release();
 if(SUCCEEDED(hr)){hr=a->put_Response(response);response->Release();}
 if(FAILED(hr))fail(hr);
 return hr;
}
static HRESULT restrictPage(ICoreWebView2*,ICoreWebView2NavigationStartingEventArgs* a){
 LPWSTR uri=nullptr;a->get_Uri(&uri);
 // Finished videos are handed over as a blob of this page.
 if(!uri||(wcscmp(uri,entry)&&wcsncmp(uri,L"blob:https://mainstage.invalid/",31)))a->put_Cancel(TRUE);
 CoTaskMemFree(uri);return S_OK;
}
static HRESULT externalLink(ICoreWebView2*,ICoreWebView2NewWindowRequestedEventArgs* a){
 LPWSTR uri=nullptr;BOOL user=FALSE;
 a->get_IsUserInitiated(&user);a->get_Uri(&uri);
 if(user&&uri&&!wcscmp(uri,L"about:blank")&&openPult(a)){CoTaskMemFree(uri);return S_OK;}
 a->put_Handled(TRUE);
 if(user&&uri)for(auto link:links)if(!wcscmp(link,uri)){ShellExecuteW(root,L"open",link,nullptr,nullptr,SW_SHOWNORMAL);break;}
 CoTaskMemFree(uri);return S_OK;
}
struct Export{ICoreWebView2DownloadStartingEventArgs* a;ICoreWebView2Deferral* wait;};
static Export pending={};
static void finishSave(bool choose){
 if(!pending.a)return;
 auto job=pending;pending={};
 LPWSTR file=nullptr;job.a->get_ResultFilePath(&file);
 wchar_t dst[4096]={};
 if(file){lstrcpynW(dst,file,4096);}CoTaskMemFree(file);
 bool webm=!_wcsicmp(PathFindExtensionW(dst),L".webm"),show=!_wcsicmp(PathFindExtensionW(dst),L".mainstage");
 OPENFILENAMEW dialog={sizeof(dialog)};dialog.hwndOwner=root;dialog.lpstrFile=dst;dialog.nMaxFile=4096;
 dialog.lpstrTitle=L"Lightshow speichern";dialog.lpstrDefExt=show?L"mainstage":webm?L"webm":L"mp4";
 dialog.lpstrFilter=show?L"Mainstage-Show (*.mainstage)\0*.mainstage\0":webm?L"WebM-Video (*.webm)\0*.webm\0":L"MP4-Video (*.mp4)\0*.mp4\0";
 dialog.Flags=OFN_OVERWRITEPROMPT|OFN_NOCHANGEDIR|OFN_PATHMUSTEXIST|OFN_EXPLORER;
 BOOL picked=choose&&GetSaveFileNameW(&dialog);
 // An unreachable download folder or an odd name closes the dialog at once. Ask again without a folder.
 if(choose&&!picked&&CommDlgExtendedError()){
   lstrcpynW(dst,show?L"Mainstage - Show.mainstage":webm?L"Mainstage - Lightshow.webm":L"Mainstage - Lightshow.mp4",4096);
   picked=GetSaveFileNameW(&dialog);
 }
 if(picked)job.a->put_ResultFilePath(dst);
 else job.a->put_Cancel(TRUE);
 job.wait->Complete();job.a->Release();job.wait->Release();
}
static HRESULT saveVideo(ICoreWebView2*,ICoreWebView2DownloadStartingEventArgs* a){
 if(pending.a||!root){a->put_Cancel(TRUE);return S_OK;}
 ICoreWebView2Deferral* d=nullptr;
 if(SUCCEEDED(a->GetDeferral(&d))){
   a->AddRef();pending={a,d};
   if(!PostMessageW(root,SAVE_MSG,0,0))finishSave(false);
 }
 return S_OK;
}
static HRESULT created(HRESULT status,ICoreWebView2Controller* c){
 if(!root)return S_OK;
 if(FAILED(status)||!c){fail(status);return S_OK;}
 ctl=c;ctl->AddRef();
 HRESULT hr=ctl->get_CoreWebView2(&view);
 if(FAILED(hr)||!view){fail(hr);return S_OK;}
 ICoreWebView2Settings* opts=nullptr;
 if(SUCCEEDED(view->get_Settings(&opts))){
   opts->put_AreDefaultContextMenusEnabled(FALSE);
   opts->put_IsStatusBarEnabled(FALSE);opts->put_IsZoomControlEnabled(FALSE);
   opts->put_AreDevToolsEnabled(FALSE);opts->Release();
 }
 EventRegistrationToken token{};
 if(FAILED(bindEvent<ICoreWebView2WebMessageReceivedEventHandler>(receive,[&](auto h){return view->add_WebMessageReceived(h,&token);}))){
 fail(E_FAIL);return S_OK;}
 hr=view->AddWebResourceRequestedFilter(L"https://mainstage.invalid/*",COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL);
 if(SUCCEEDED(hr))hr=bindEvent<ICoreWebView2WebResourceRequestedEventHandler>(serve,[&](auto h){return view->add_WebResourceRequested(h,&token);});
 if(SUCCEEDED(hr))hr=bindEvent<ICoreWebView2NavigationStartingEventHandler>(restrictPage,[&](auto h){return view->add_NavigationStarting(h,&token);});
 if(SUCCEEDED(hr))hr=bindEvent<ICoreWebView2NewWindowRequestedEventHandler>(externalLink,[&](auto h){return view->add_NewWindowRequested(h,&token);});
 if(FAILED(hr)){fail(hr);return S_OK;}
 bindEvent<ICoreWebView2ContainsFullScreenElementChangedEventHandler>(fullChanged,[&](auto h){return view->add_ContainsFullScreenElementChanged(h,&token);});
 ICoreWebView2_4* newer=nullptr;
 if(SUCCEEDED(view->QueryInterface(IID_PPV_ARGS(&newer)))){
   bindEvent<ICoreWebView2DownloadStartingEventHandler>(saveVideo,[&](auto h){return newer->add_DownloadStarting(h,&token);});newer->Release();
 }
 resize();ctl->put_IsVisible(TRUE);
 hr=view->Navigate(entry);if(FAILED(hr))fail(hr);
 if(GetForegroundWindow()==root)ctl->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);
 return S_OK;
}
static HRESULT ready(HRESULT status,ICoreWebView2Environment* e){
 if(!root)return S_OK;
 if(FAILED(status)||!e){fail(status);return S_OK;}
 engine=e;e->AddRef();
 HRESULT hr=bindEvent<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(created,[&](auto h){return e->CreateCoreWebView2Controller(root,h);});
 if(FAILED(hr)){fail(hr);}return S_OK;
}
static LRESULT CALLBACK events(HWND w,UINT msg,WPARAM wp,LPARAM lp){
 switch(msg){
 case WM_GETMINMAXINFO:{
   auto m=(MINMAXINFO*)lp;m->ptMinTrackSize={660,480};return 0;}
 case WM_SIZE:resize();return 0;
 case WM_MOVE:if(ctl)ctl->NotifyParentWindowPositionChanged();return 0;
 case WM_SETFOCUS:if(ctl)ctl->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return 0;
 case WM_DPICHANGED:{
   RECT rc=*(RECT*)lp;SetWindowPos(w,nullptr,rc.left,rc.top,rc.right-rc.left,rc.bottom-rc.top,SWP_NOZORDER|SWP_NOACTIVATE);resize();return 0;}
 case WM_PAINT:{
   PAINTSTRUCT ps;HDC dc=BeginPaint(w,&ps);RECT r;GetClientRect(w,&r);
   FillRect(dc,&r,bg);SetBkMode(dc,TRANSPARENT);SetTextColor(dc,RGB(195,184,255));
   SelectObject(dc,GetStockObject(DEFAULT_GUI_FONT));DrawTextW(dc,L"Mainstage wird gestartet …",-1,&r,DT_CENTER|DT_VCENTER|DT_SINGLELINE);
   EndPaint(w,&ps);return 0;}
 case WM_APP+85:if(!id.empty()&&track.empty())beginAudio();return 0;
 case WM_TIMER:if(wp==85){poll();return 0;}break;
 case SAVE_MSG:finishSave(true);return 0;
 case ERROR_MSG:{
   wchar_t text[460];
   swprintf(text,460,L"Mainstage konnte die Grafikansicht nicht starten (0x%08X).\n\nPrüfe die Microsoft Edge WebView2 Runtime und starte Mainstage erneut. Möchtest du die Downloadseite von Microsoft öffnen?",(unsigned)wp);
   if(MessageBoxW(w,text,L"Mainstage",MB_YESNO|MB_ICONWARNING)==IDYES)
     ShellExecuteW(w,L"open",L"https://developer.microsoft.com/microsoft-edge/webview2/",nullptr,nullptr,SW_SHOWNORMAL);
   DestroyWindow(w);return 0;}
 case WM_DESTROY:
   if(pultWnd)DestroyWindow(pultWnd);
   stopJob();releaseFile();root=nullptr;finishSave(false);
   if(ctl){auto t=ctl;ctl=nullptr;t->Close();t->Release();}
   if(view){view->Release();view=nullptr;}
   if(engine){engine->Release();engine=nullptr;}
   PostQuitMessage(0);return 0;
 }
 return DefWindowProcW(w,msg,wp,lp);
}
int WINAPI wWinMain(HINSTANCE inst,HINSTANCE,LPWSTR,int show){
 if(FAILED(OleInitialize(nullptr)))return 1;
 SetCurrentProcessExplicitAppUserModelID(L"Mainstage.Beta.Player");
 bg=CreateSolidBrush(RGB(11,11,18));
 WNDCLASSEXW wc={sizeof(wc)};wc.hInstance=inst;wc.lpfnWndProc=events;wc.lpszClassName=L"MainstageBetaWindow";
 wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);wc.hbrBackground=bg;
 wc.hIcon=LoadIconW(inst,MAKEINTRESOURCEW(101));
 wc.hIconSm=(HICON)LoadImageW(inst,MAKEINTRESOURCEW(101),IMAGE_ICON,16,16,LR_DEFAULTCOLOR);
 RegisterClassExW(&wc);
 RECT work={};SystemParametersInfoW(SPI_GETWORKAREA,0,&work,0);
 int width=(work.right-work.left)*9/10,height=(work.bottom-work.top)*9/10;
 root=CreateWindowExW(0,wc.lpszClassName,L"Mainstage 2.0 · Beta 2",WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,work.left+width/18,work.top+height/18,width,height,nullptr,nullptr,inst,nullptr);
 if(!root)return 2;
 BOOL useDark=TRUE;DwmSetWindowAttribute(root,20,&useDark,sizeof(useDark));
 ShowWindow(root,show);UpdateWindow(root);
 PWSTR local=nullptr;
 HRESULT hr=SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&local);
 if(SUCCEEDED(hr)){
   wstring dir=wstring(local)+L"\\Mainstage";CoTaskMemFree(local);
   CreateDirectoryW(dir.c_str(),nullptr);dir+=L"\\Beta2";
   hr=bindEvent<ICoreWebView2CreateCoreWebView2EnvironmentCompletedHandler>(ready,[&](auto h){return CreateCoreWebView2EnvironmentWithOptions(nullptr,dir.c_str(),nullptr,h);});
 }
 if(FAILED(hr))fail(hr);
 MSG m={};while(GetMessageW(&m,nullptr,0,0)>0){TranslateMessage(&m);DispatchMessageW(&m);}
 OleUninitialize();DeleteObject(bg);return 0;
}
