from machine import Pin
from time import sleep
import dht

sensor = dht.DHT11(Pin(15))

while True:
    sleep(2)
    try:
        sensor.measure()
        grados = sensor.temperature()
        humedad = sensor.humidity()
        print(grados, "°C,", humedad, "% de humedad")
    except OSError:
        print("El sensor no responde")
