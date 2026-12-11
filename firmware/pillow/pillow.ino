// Smart Sleep Pillow - BLE firmware (ESP32 dev board)
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>
#include <Preferences.h>
#define SVC "7a1e0001-5b3c-4f2a-9c1d-0a2b3c4d5e6f"
#define CMD "7a1e0002-5b3c-4f2a-9c1d-0a2b3c4d5e6f"
#define STA "7a1e0003-5b3c-4f2a-9c1d-0a2b3c4d5e6f"
const int FSR[3][2]={{33,32},{35,34},{39,36}}, MOT[3]={25,26,27}, BTN=13;
BLECharacteristic *sta; Preferences pf;
int alarmMin=390, on=0, maxPct=80, ramp=1, pat=0, mode=-1, thr=25;
float lv[3]; int zone=-1, lastZone=1, state=0, testZ=-1, fired=-1;  // state 0 idle, 1 ringing, 2 snoozed
long base=-1; unsigned long t0, ringAt, snoozeAt, testAt;

long nowSec(){ return base<0 ? -1 : (base+(millis()-t0)/1000)%86400; }
void motors(int z,int duty){ for(int i=0;i<3;i++) analogWrite(MOT[i], (z==3||z==i)?duty:0); }
void stopAll(){ state=0; testZ=-1; motors(-1,0); }

class Cmd: public BLECharacteristicCallbacks{
  void onWrite(BLECharacteristic *c){
    String s=String(c->getValue().c_str()); long a,b,d,e,f;
    if(s[0]=='N'){ base=s.substring(2).toInt(); t0=millis(); }
    else if(s[0]=='A' && sscanf(s.c_str(),"A,%ld,%ld",&a,&b)==2){
      alarmMin=a; on=b; fired=-1; pf.putInt("a",a); pf.putInt("on",b); }
    else if(s[0]=='C' && sscanf(s.c_str(),"C,%ld,%ld,%ld,%ld,%ld",&a,&b,&d,&e,&f)==5){
      maxPct=constrain(a,30,100); ramp=constrain(b,1,10); pat=d; mode=e; thr=constrain(f,5,80);
      pf.putInt("m",maxPct); pf.putInt("r",ramp); pf.putInt("p",pat); pf.putInt("z",mode); pf.putInt("t",thr); }
    else if(s[0]=='M'){ testZ=constrain((int)s.substring(2).toInt(),0,2); testAt=millis(); }
    else if(s[0]=='X') stopAll();
    else if(s[0]=='Z' && state==1){ state=2; snoozeAt=millis(); motors(-1,0); }
  }
};
class Srv: public BLEServerCallbacks{ void onDisconnect(BLEServer*){ BLEDevice::startAdvertising(); } };

void setup(){
  pinMode(BTN,INPUT_PULLDOWN);
  for(int i=0;i<3;i++) pinMode(MOT[i],OUTPUT);
  motors(-1,0);
  pf.begin("pillow");
  alarmMin=pf.getInt("a",390); on=pf.getInt("on",0); maxPct=pf.getInt("m",80); ramp=pf.getInt("r",1);
  pat=pf.getInt("p",0); mode=pf.getInt("z",-1); thr=pf.getInt("t",25);
  BLEDevice::init("SmartPillow");
  BLEServer *s=BLEDevice::createServer(); s->setCallbacks(new Srv());
  BLEService *v=s->createService(SVC);
  v->createCharacteristic(CMD,BLECharacteristic::PROPERTY_WRITE)->setCallbacks(new Cmd());
  sta=v->createCharacteristic(STA,BLECharacteristic::PROPERTY_NOTIFY); sta->addDescriptor(new BLE2902());
  v->start(); s->getAdvertising()->addServiceUUID(SVC); BLEDevice::startAdvertising();
}

void loop(){
  int best=-1; float top=thr;
  for(int z=0;z<3;z++){
    float p=(analogRead(FSR[z][0])+analogRead(FSR[z][1]))/2.0*100/4095;
    lv[z]=lv[z]*0.7+p*0.3;
    if(lv[z]>top){ top=lv[z]; best=z; }
  }
  zone=best; if(best>=0) lastZone=best;
  long n=nowSec();
  if(on && state==0 && n>=0 && n/60==alarmMin && fired!=alarmMin){ state=1; fired=alarmMin; ringAt=millis(); }
  if(n>=0 && n/60!=alarmMin) fired=-1;
  if(state==2 && millis()-snoozeAt>300000UL){ state=1; ringAt=millis(); }
  if(digitalRead(BTN)) stopAll();
  if(state==1){
    unsigned long el=millis()-ringAt;
    if(el>180000UL) stopAll();                       // safety cut-off
    else{
      int duty=min(50+(int)(el/(ramp*1000UL))*15, maxPct*255/100);
      if(pat==1 && (el/500)%2) duty=0;               // pulse
      int z = mode==-1 ? lastZone : mode;            // follow head, one zone, or 3 = all
      if(pat==2) z=(el/400)%3;                       // wave
      motors(z,duty);
    }
  } else if(testZ>=0){
    if(millis()-testAt<1000) motors(testZ,maxPct*255/100); else { testZ=-1; motors(-1,0); }
  }
  char m[24]; snprintf(m,sizeof m,"S,%d,%d,%d,%d,%d",zone,(int)lv[0],(int)lv[1],(int)lv[2],state);
  sta->setValue((uint8_t*)m,strlen(m)); sta->notify();
  delay(100);
}
