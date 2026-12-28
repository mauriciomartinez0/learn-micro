const int SENSOR = 12;

void setup() {
  pinMode(SENSOR, INPUT);
  Serial.begin(9600);
}

void loop() {
  if (digitalRead(SENSOR) == HIGH) {
    Serial.println("Negro");
  } else {
    Serial.println("Blanco");
  }
  delay(200);
}
