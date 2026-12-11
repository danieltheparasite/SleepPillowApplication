# Puff - Smart Sleep Pillow app
1. Flash `firmware/pillow/pillow.ino` (Arduino IDE, ESP32 board package, "ESP32 Dev Module"). If it is too big, pick Partition Scheme "Huge APP".
2. Put the contents of `app/` on any HTTPS host (e.g. Vercel: import repo, preset Other).
3. Android: open the link in Chrome > menu > Install app. iPhone: Safari has no Web Bluetooth; use the Bluefy browser.
4. Pillow tab > Connect > SmartPillow.

Pins: FSR L 33,32 · C 35,34 · R 39,36 · motors 25,26,27 · stop button 13 (to 3.3 V).

Protocol (write): N,secondsOfDay | A,minuteOfDay,on | C,max,rampSec,pattern,zoneMode,threshold | M,zone | Z snooze | X stop
Notify: S,zone,left,centre,right,state(0 idle,1 ringing,2 snoozed)

Not included yet: IMU sleep index, sound masking, cloud. Wake-up XP needs the app open and connected.
