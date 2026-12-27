const int TRIG = 8;
const int ECHO = 7;
const int ZUMBADOR = 9;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(ZUMBADOR, OUTPUT);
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
  Serial.println(cm);
  if (cm > 0 && cm < 50) {
    digitalWrite(ZUMBADOR, HIGH);
    delay(50);
    digitalWrite(ZUMBADOR, LOW);
    delay(cm * 10);
  } else {
    delay(100);
  }
}
