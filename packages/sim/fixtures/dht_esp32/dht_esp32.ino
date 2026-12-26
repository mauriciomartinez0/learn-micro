// Lee un DHT11 en el pin 4 con la librería. Lo usa packages/sim/src/harness.test.ts.
#include <DHT.h>
DHT sensor(4, DHT11);

void setup() {
  Serial.begin(115200);
  sensor.begin();
}

void loop() {
  Serial.printf("%.1f %.1f\n", sensor.readTemperature(false, true), sensor.readHumidity());
  delay(500);
}
