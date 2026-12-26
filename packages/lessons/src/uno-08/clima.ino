#include <DHT.h>

const int DATOS = 2;
DHT sensor(DATOS, DHT11);

void setup() {
  Serial.begin(9600);
  sensor.begin();
}

void loop() {
  delay(2000);
  float temperatura = sensor.readTemperature();
  float humedad = sensor.readHumidity();
  if (isnan(temperatura)) {
    Serial.println("El sensor no responde");
    return;
  }
  Serial.print(temperatura);
  Serial.print(" °C, ");
  Serial.print(humedad);
  Serial.println(" % de humedad");
}
