// Build with g++ -O2 -std=c++17 runtime/monitor.cpp -ldl -o runtime/monitor
// NVML is supplied by the installed driver. No CUDA SDK or Python process per sample.
#include <dlfcn.h>
#include <poll.h>
#include <iostream>
#include <string>
#include <cstdint>
using U=unsigned;
struct Util{U gpu,mem;};
struct Memory{uint64_t total,free,used;};
void *lib,*gpu;
template<class... A> bool call(const char *n,A... args){
    auto f=reinterpret_cast<int(*)(A...)>(dlsym(lib,n));
    return f && f(args...)==0;
}
int main(){
    lib=dlopen("libnvidia-ml.so.1",RTLD_NOW|RTLD_LOCAL);
    if(!lib||!call("nvmlInit_v2")||!call("nvmlDeviceGetHandleByIndex_v2",0u,&gpu))return 1;
    std::string line;
    pollfd input{0,POLLIN,0};
    while(poll(&input,1,12500)>0&&std::getline(std::cin,line)){
        U v=0;
        Util u{};
        Memory m{};
        std::cout<<"{";
        bool comma=false;
        auto field=[&](const char* key,std::string val){
            if(comma)std::cout<<",";
            comma=true;
            std::cout<<'"'<<key<<"\":\""<<val<<'"';
        };
        if(call("nvmlDeviceGetTemperature",gpu,0u,&v))field("temp",std::to_string(v));
        if(call("nvmlDeviceGetUtilizationRates",gpu,&u)){
            field("load",std::to_string(u.gpu));field("bandwidth",std::to_string(u.mem));
        }
        if(call("nvmlDeviceGetMemoryInfo",gpu,&m)){
            field("used",std::to_string(m.used>>20));field("total",std::to_string(m.total>>20));
        }
        if(call("nvmlDeviceGetClockInfo",gpu,0u,&v))field("clock",std::to_string(v));
        if(call("nvmlDeviceGetClockInfo",gpu,2u,&v))field("memClock",std::to_string(v));
        if(call("nvmlDeviceGetPerformanceState",gpu,&v))field("state","P"+std::to_string(v));
        if(call("nvmlDeviceGetPowerUsage",gpu,&v))field("watts",std::to_string(v/1000.0));
        if(call("nvmlDeviceGetFanSpeed",gpu,&v))field("fan",std::to_string(v));
        std::cout<<"}"<<std::endl;
    }
    call("nvmlShutdown");
}
