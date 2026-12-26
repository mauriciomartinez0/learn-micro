// Una pieza de cada tipo: botón en 2, perilla en A0, LED con PWM en 5, HC-SR04 en 8 y 7, y servo en 6.
// Lo usa packages/sim/src/harness.test.ts.
#include <Servo.h>
Servo motor;

void setup() {
  pinMode(2, INPUT_PULLUP);
  pinMode(3, INPUT);
  pinMode(8, OUTPUT);
  pinMode(7, INPUT);
  motor.attach(6);
  Serial.begin(115200);
}

void loop() {
  int perilla = analogRead(A0);
  digitalWrite(8, LOW);
  delayMicroseconds(2);
  digitalWrite(8, HIGH);
  delayMicroseconds(10);
  digitalWrite(8, LOW);
  long us = pulseIn(7, HIGH, 30000);
  motor.write(map(perilla, 0, 1023, 0, 180));
  // El 9 comparte temporizador con Servo: el PWM va por el 5.
  analogWrite(5, perilla / 4);
  Serial.print(digitalRead(2));
  Serial.print(' ');
  Serial.print(digitalRead(3));
  Serial.print(' ');
  Serial.print(perilla);
  Serial.print(' ');
  Serial.println(us / 58);
  delay(20);
}
