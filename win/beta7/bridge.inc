#include <wincrypt.h>
static ULONGLONG launchedAt=0;
static HANDLE held=INVALID_HANDLE_VALUE;
static void releaseFile(){if(held!=INVALID_HANDLE_VALUE){CloseHandle(held);held=INVALID_HANDLE_VALUE;}}
static std::string payload;
static HANDLE child=nullptr,reader=nullptr;
static wstring track,id;
static HANDLE inputAI=INVALID_HANDLE_VALUE;
static wstring staged;
static void stopJob(){
 payload.clear();KillTimer(root,85);
 if(child){if(WaitForSingleObject(child,0)==WAIT_TIMEOUT){TerminateProcess(child,1);WaitForSingleObject(child,1000);}CloseHandle(child);child=nullptr;}
 if(inputAI!=INVALID_HANDLE_VALUE){CloseHandle(inputAI);inputAI=INVALID_HANDLE_VALUE;}
 if(!staged.empty()){DeleteFileW(staged.c_str());staged.clear();}
 if(reader){CloseHandle(reader);reader=nullptr;}
}
static void reply(const wchar_t* state,const wstring& result=L"null"){
 wstring name;
 for(auto ch:wstring(PathFindFileNameW(track.c_str()))){wchar_t out[8];swprintf(out,8,L"\\u%04x",(unsigned)ch);name+=out;}
 if(view)view->PostWebMessageAsJson((L"{\"v\":1,\"job\":\""+id+L"\",\"state\":\""+state+L"\",\"name\":\""+name+L"\",\"result\":"+result+L"}").c_str());
}
static void poll(){
 if(!child)return;
 if(GetTickCount64()-launchedAt>14400000){stopJob();reply(L"fallback");return;}
 DWORD code=1,n=0,available=0;char buf[32768];
 for(int i=0;i<32&&PeekNamedPipe(reader,nullptr,0,nullptr,&available,nullptr)&&available;i++){
   if(!ReadFile(reader,buf,available>sizeof(buf)?sizeof(buf):available,&n,nullptr)||!n)break;
   payload.append(buf,n);
   if(payload.size()>4000000){stopJob();reply(L"fallback");return;}
 }
 if(WaitForSingleObject(child,0)==WAIT_TIMEOUT)return;
 if(PeekNamedPipe(reader,nullptr,0,nullptr,&available,nullptr)&&available)return;
 GetExitCodeProcess(child,&code);
 if(!code&&!payload.empty()&&payload.front()=='{'&&payload.back()=='}')
  reply(L"ready",wstring(payload.begin(),payload.end()));
 else reply(L"fallback");
 stopJob();
}
static void launchWorker(bool ai){
 wchar_t base[4096]={};GetModuleFileNameW(NULL,base,4096);PathRemoveFileSpecW(base);
 wstring exe=wstring(base)+L"\\Runtime\\python.exe";
 wstring cmd=L"\""+exe+L"\" -I \""+wstring(base)+L"\\worker.py\" \""+track+L"\"";
 if(ai)cmd+=L" --ai";
 SECURITY_ATTRIBUTES sa={sizeof(sa),nullptr,TRUE};
 HANDLE writer=nullptr;
 if(!CreatePipe(&reader,&writer,&sa,0)){reply(L"fallback");return;}
 SetHandleInformation(reader,HANDLE_FLAG_INHERIT,0);
 STARTUPINFOW si={sizeof(si)};si.dwFlags=STARTF_USESTDHANDLES;si.hStdOutput=writer;
 si.hStdInput=si.hStdError=CreateFileW(L"NUL",GENERIC_READ|GENERIC_WRITE,FILE_SHARE_READ|FILE_SHARE_WRITE,&sa,OPEN_EXISTING,0,0);
 PROCESS_INFORMATION pi={};
 BOOL ok=CreateProcessW(exe.c_str(),cmd.data(),nullptr,nullptr,TRUE,CREATE_NO_WINDOW,nullptr,base,&si,&pi);
 CloseHandle(writer);CloseHandle(si.hStdError);
 if(!ok){stopJob();reply(L"fallback");return;}
 CloseHandle(pi.hThread);child=pi.hProcess;launchedAt=GetTickCount64();
 if(!SetTimer(root,85,80,nullptr)){stopJob();reply(L"fallback");}
}
static void beginAudio(){
 wchar_t f[4096]={};
 OPENFILENAMEW o={sizeof(o)};o.hwndOwner=root;o.lpstrFile=f;o.nMaxFile=4096;
 o.lpstrFilter=L"Audio\0*.wav;*.mp3;*.flac;*.ogg;*.m4a;*.aac\0";o.Flags=OFN_FILEMUSTEXIST|OFN_NOCHANGEDIR|OFN_EXPLORER|OFN_PATHMUSTEXIST;
 if(!GetOpenFileNameW(&o)){reply(L"cancel");return;}
 releaseFile();held=CreateFileW(f,GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,FILE_ATTRIBUTE_NORMAL,nullptr);if(held==INVALID_HANDLE_VALUE){reply(L"fallback");return;}track=f;
 launchWorker(false);
}
// The key for the Claude API, encrypted by Windows for this account (DPAPI). It goes only to our own page.
static wstring keyFile(){
 PWSTR local=nullptr;wstring f;
 if(SUCCEEDED(SHGetKnownFolderPath(FOLDERID_LocalAppData,0,nullptr,&local)))f=wstring(local)+L"\\Mainstage\\Claude.key";
 CoTaskMemFree(local);return f;
}
static bool keyText(const wstring& k){
 return k.size()>20&&k.size()<400&&k.find_first_not_of(L"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_")==wstring::npos;
}
static bool saveKey(const wstring& k){
 if(!keyText(k)||keyFile().empty())return false;
 DATA_BLOB in={(DWORD)(k.size()*sizeof(wchar_t)),(BYTE*)k.data()},out={};
 if(!CryptProtectData(&in,L"Mainstage",nullptr,nullptr,nullptr,CRYPTPROTECT_UI_FORBIDDEN,&out))return false;
 HANDLE f=CreateFileW(keyFile().c_str(),GENERIC_WRITE,0,nullptr,CREATE_ALWAYS,FILE_ATTRIBUTE_NORMAL,nullptr);DWORD n=0;
 bool ok=f!=INVALID_HANDLE_VALUE&&WriteFile(f,out.pbData,out.cbData,&n,nullptr)&&n==out.cbData;
 if(f!=INVALID_HANDLE_VALUE)CloseHandle(f);
 LocalFree(out.pbData);return ok;
}
static wstring loadKey(){
 HANDLE f=CreateFileW(keyFile().c_str(),GENERIC_READ,FILE_SHARE_READ,nullptr,OPEN_EXISTING,0,nullptr);
 if(f==INVALID_HANDLE_VALUE)return L"";
 BYTE buf[4096];DWORD n=0;BOOL read=ReadFile(f,buf,sizeof(buf),&n,nullptr);CloseHandle(f);
 DATA_BLOB in={n,buf},out={};
 if(!read||!n||!CryptUnprotectData(&in,nullptr,nullptr,nullptr,nullptr,CRYPTPROTECT_UI_FORBIDDEN,&out))return L"";
 wstring k((wchar_t*)out.pbData,out.cbData/sizeof(wchar_t));
 SecureZeroMemory(out.pbData,out.cbData);LocalFree(out.pbData);
 return keyText(k)?k:L"";
}
static void replyKey(bool ok,const wstring& k=L""){
 if(view)view->PostWebMessageAsJson((wstring(L"{\"v\":1,\"kind\":\"key\",\"ok\":")+(ok?L"true":L"false")+L",\"key\":\""+k+L"\"}").c_str());
}
static HRESULT receive(ICoreWebView2*,ICoreWebView2WebMessageReceivedEventArgs* a){
 LPWSTR src=nullptr,msg=nullptr;a->get_Source(&src);
 if(src&&!wcscmp(src,entry)&&SUCCEEDED(a->TryGetWebMessageAsString(&msg))&&msg){
  wstring s=msg;
  if(s==L"pult")raisePult();
  else if(s==L"key:load"){wstring k=loadKey();replyKey(!k.empty(),k);}
  else if(s.rfind(L"key:save:",0)==0)replyKey(saveKey(s.substr(9)));
  else if(s==L"key:clear"){DeleteFileW(keyFile().c_str());replyKey(true);}
  else if(s==L"stop:"+id){stopJob();releaseFile();track.clear();id.clear();}
  else if(s.size()==38&&s.substr(0,6)==L"begin:"&&s.find_first_not_of(L"0123456789abcdef",6)==wstring::npos){
    stopJob();releaseFile();id=s.substr(6);track.clear();
    wchar_t tmp[MAX_PATH+1]={};DWORD len=GetTempPathW(MAX_PATH,tmp);
    if(len&&len<MAX_PATH){
     track=wstring(tmp)+L"Mainstage-"+id+L".tmp";
     inputAI=CreateFileW(track.c_str(),GENERIC_WRITE,0,nullptr,CREATE_NEW,FILE_ATTRIBUTE_TEMPORARY,nullptr);
    }
    if(inputAI!=INVALID_HANDLE_VALUE){staged=track;reply(L"ack");}else reply(L"fallback");
  }
  else if(inputAI!=INVALID_HANDLE_VALUE&&s.size()<710000&&s.rfind(L"chunk:"+id+L":",0)==0){
    DWORD n=524288,w=0;BYTE *data=new BYTE[n];
    bool ok=CryptStringToBinaryW(s.c_str()+39,0,CRYPT_STRING_BASE64,data,&n,nullptr,nullptr)&&n&&WriteFile(inputAI,data,n,&w,nullptr)&&w==n;
    delete[] data;
    if(ok)reply(L"ack");else{stopJob();reply(L"fallback");}
  }
  else if(inputAI!=INVALID_HANDLE_VALUE&&s==L"infer:"+id){
    CloseHandle(inputAI);inputAI=INVALID_HANDLE_VALUE;launchWorker(true);
  }
  else if(s.size()==37&&s.substr(0,5)==L"open:"&&s.find_first_not_of(L"0123456789abcdef",5)==wstring::npos){
    stopJob();releaseFile();track.clear();id=s.substr(5);PostMessageW(root,WM_APP+85,0,0);
  }
 }
 CoTaskMemFree(src);CoTaskMemFree(msg);return S_OK;
}
