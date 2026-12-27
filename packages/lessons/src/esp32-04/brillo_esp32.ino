const int PERILLA = 34;
const int LED = 23;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(115200);
}

void loop() {
  int lectura = analogRead(PERILLA);
  int brillo = map(lectura, 0, 4095, 0, 255);
  analogWrite(LED, brillo);
  Serial.printf("Lectura %d, brillo %d\n", lectura, brillo);
  delay(100);
}
