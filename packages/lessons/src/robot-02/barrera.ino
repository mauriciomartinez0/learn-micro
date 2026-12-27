#include <Servo.h>
const int TRIG = 8;
const int ECHO = 7;
Servo barrera;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  barrera.attach(6);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long us = pulseIn(ECHO, HIGH);
  float cm = us / 58.0;
  bool cerca = cm > 0 && cm < 20;
  barrera.write(cerca ? 90 : 0);
  Serial.println(cm);
  delay(100);
}
