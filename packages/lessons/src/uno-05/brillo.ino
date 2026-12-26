const int PERILLA = A0;
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int lectura = analogRead(PERILLA);
  int brillo = map(lectura, 0, 1023, 0, 255);
  analogWrite(LED, brillo);
  Serial.println(brillo);
  delay(100);
}
