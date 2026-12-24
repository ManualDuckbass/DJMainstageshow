#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>
FILE *tmpfile(void){
 char name[]="./nsis-build-XXXXXX";
 int fd=mkstemp(name);
 if(fd<0)return NULL;
 unlink(name);
 return fdopen(fd,"w+b");
}
