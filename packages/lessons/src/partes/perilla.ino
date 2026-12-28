const int PERILLA = A0;

void setup() {
  Serial.begin(9600);
}

void loop() {
  int lectura = analogRead(PERILLA);
  Serial.println(lectura);
  delay(200);
}
