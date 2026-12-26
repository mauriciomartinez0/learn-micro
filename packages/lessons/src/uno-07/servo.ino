#include <Servo.h>
Servo motor;

void setup() {
  motor.attach(6);
  Serial.begin(9600);
}

void loop() {
  motor.write(0);
  Serial.println("0 grados");
  delay(1000);
  motor.write(90);
  Serial.println("90 grados");
  delay(1000);
  motor.write(180);
  Serial.println("180 grados");
  delay(1000);
}
