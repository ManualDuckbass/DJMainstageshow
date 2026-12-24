// Second window for the desk. The page opens about:blank and fills it itself, this file only provides
// the frame. Without a frame of our own WebView2 falls back to its plain popup.
static HWND pultWnd=nullptr;
static ICoreWebView2Controller* pultCtl=nullptr;
static ICoreWebView2NewWindowRequestedEventArgs* pultArgs=nullptr;
static ICoreWebView2Deferral* pultWait=nullptr;
static void answerPult(ICoreWebView2* page,bool handled){
 if(!pultArgs)return;
 auto a=pultArgs;auto d=pultWait;pultArgs=nullptr;pultWait=nullptr;
 if(page&&FAILED(a->put_NewWindow(page)))handled=false;
 a->put_Handled(handled);d->Complete();d->Release();a->Release();
}
static HRESULT pultNavigate(ICoreWebView2*,ICoreWebView2NavigationStartingEventArgs* a){
 LPWSTR uri=nullptr;a->get_Uri(&uri);
 if(!uri||wcscmp(uri,L"about:blank"))a->put_Cancel(TRUE);
 CoTaskMemFree(uri);return S_OK;
}
static HRESULT pultPopup(ICoreWebView2*,ICoreWebView2NewWindowRequestedEventArgs* a){return a->put_Handled(TRUE);}
static HRESULT pultClose(ICoreWebView2*,IUnknown*){if(pultWnd)PostMessageW(pultWnd,WM_CLOSE,0,0);return S_OK;}
static void sizePult(){
 if(pultCtl&&pultWnd&&!IsIconic(pultWnd)){RECT r;GetClientRect(pultWnd,&r);pultCtl->put_Bounds(r);}
}
static HRESULT pultReady(HRESULT status,ICoreWebView2Controller* c){
 if(!pultWnd||!pultArgs){if(c)c->Close();return S_OK;}
 ICoreWebView2* page=nullptr;
 if(FAILED(status)||!c||FAILED(c->get_CoreWebView2(&page))||!page){
   answerPult(nullptr,false);if(c)c->Close();DestroyWindow(pultWnd);return S_OK;
 }
 pultCtl=c;c->AddRef();
 ICoreWebView2Settings* opts=nullptr;
 if(SUCCEEDED(page->get_Settings(&opts))){
   opts->put_AreDefaultContextMenusEnabled(FALSE);opts->put_IsStatusBarEnabled(FALSE);
   opts->put_IsZoomControlEnabled(FALSE);opts->put_AreDevToolsEnabled(FALSE);
   // No reload by F5, the page would lose its content.
   ICoreWebView2Settings3* more=nullptr;
   if(SUCCEEDED(opts->QueryInterface(IID_PPV_ARGS(&more)))){more->put_AreBrowserAcceleratorKeysEnabled(FALSE);more->Release();}
   opts->Release();
 }
 EventRegistrationToken token{};
 bindEvent<ICoreWebView2NavigationStartingEventHandler>(pultNavigate,[&](auto h){return page->add_NavigationStarting(h,&token);});
 bindEvent<ICoreWebView2NewWindowRequestedEventHandler>(pultPopup,[&](auto h){return page->add_NewWindowRequested(h,&token);});
 bindEvent<ICoreWebView2WindowCloseRequestedEventHandler>(pultClose,[&](auto h){return page->add_WindowCloseRequested(h,&token);});
 sizePult();c->put_IsVisible(TRUE);answerPult(page,true);page->Release();
 c->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return S_OK;
}
static LRESULT CALLBACK pultEvents(HWND w,UINT msg,WPARAM wp,LPARAM lp){
 switch(msg){
 case WM_GETMINMAXINFO:((MINMAXINFO*)lp)->ptMinTrackSize={560,420};return 0;
 case WM_SIZE:sizePult();return 0;
 case WM_MOVE:if(pultCtl)pultCtl->NotifyParentWindowPositionChanged();return 0;
 case WM_SETFOCUS:if(pultCtl)pultCtl->MoveFocus(COREWEBVIEW2_MOVE_FOCUS_REASON_PROGRAMMATIC);return 0;
 case WM_DPICHANGED:{
   RECT r=*(RECT*)lp;SetWindowPos(w,nullptr,r.left,r.top,r.right-r.left,r.bottom-r.top,SWP_NOZORDER|SWP_NOACTIVATE);return 0;}
 case WM_DESTROY:
   pultWnd=nullptr;answerPult(nullptr,true);
   if(pultCtl){auto c=pultCtl;pultCtl=nullptr;c->Close();c->Release();}
   return 0;
 }
 return DefWindowProcW(w,msg,wp,lp);
}
// Prefers a second screen. On a single one the desk covers the lower right part of the stage.
static BOOL CALLBACK otherScreen(HMONITOR m,HDC,LPRECT,LPARAM out){
 if(m==MonitorFromWindow(root,MONITOR_DEFAULTTONEAREST))return TRUE;
 *(HMONITOR*)out=m;return FALSE;
}
static void raisePult(){
 if(!pultWnd)return;
 if(IsIconic(pultWnd))ShowWindow(pultWnd,SW_RESTORE);
 SetForegroundWindow(pultWnd);
}
// True when the request was taken over.
static bool openPult(ICoreWebView2NewWindowRequestedEventArgs* a){
 if(pultWnd||pultArgs)return false;
 HMONITOR screen=nullptr;EnumDisplayMonitors(nullptr,nullptr,otherScreen,(LPARAM)&screen);
 bool second=screen!=nullptr;if(!second)screen=MonitorFromWindow(root,MONITOR_DEFAULTTONEAREST);
 MONITORINFO m={sizeof(m)};GetMonitorInfoW(screen,&m);RECT r=m.rcWork;
 int width=(r.right-r.left)*(second?92:74)/100,height=(r.bottom-r.top)*(second?92:78)/100;
 int x=second?r.left+(r.right-r.left-width)/2:r.right-width,y=second?r.top+(r.bottom-r.top-height)/2:r.bottom-height;
 HINSTANCE inst=GetModuleHandleW(nullptr);
 static bool known=false;
 if(!known){
   WNDCLASSEXW wc={sizeof(wc)};wc.hInstance=inst;wc.lpfnWndProc=pultEvents;wc.lpszClassName=L"MainstagePultWindow";
   wc.hCursor=LoadCursorW(nullptr,IDC_ARROW);wc.hbrBackground=bg;wc.hIcon=LoadIconW(inst,MAKEINTRESOURCEW(101));
   known=RegisterClassExW(&wc)!=0;
 }
 ICoreWebView2Deferral* d=nullptr;if(FAILED(a->GetDeferral(&d)))return false;
 a->AddRef();pultArgs=a;pultWait=d;
 pultWnd=CreateWindowExW(0,L"MainstagePultWindow",L"Mainstage · Pult-Fenster",WS_OVERLAPPEDWINDOW|WS_CLIPCHILDREN,x,y,width,height,nullptr,nullptr,inst,nullptr);
 if(!pultWnd){answerPult(nullptr,false);return true;}
 BOOL dark=TRUE;DwmSetWindowAttribute(pultWnd,20,&dark,sizeof(dark));ShowWindow(pultWnd,SW_SHOW);
 if(FAILED(bindEvent<ICoreWebView2CreateCoreWebView2ControllerCompletedHandler>(pultReady,[&](auto h){return engine->CreateCoreWebView2Controller(pultWnd,h);}))){
   answerPult(nullptr,false);DestroyWindow(pultWnd);
 }
 return true;
}
