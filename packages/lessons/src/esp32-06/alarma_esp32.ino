#include <DHT.h>

const int DATOS = 4;
const int LUZ = 2;
const float LIMITE = 30;
DHT sensor(DATOS, DHT11);

void setup() {
  pinMode(LUZ, OUTPUT);
  Serial.begin(115200);
  sensor.begin();
}

void loop() {
  delay(2000);
  float grados = sensor.readTemperature();
  if (isnan(grados)) {
    Serial.println("El sensor no responde");
    return;
  }
  bool calor = grados > LIMITE;
  digitalWrite(LUZ, calor);
  Serial.printf("%.0f °C: %s\n", grados, calor ? "hace calor" : "todo bien");
}
