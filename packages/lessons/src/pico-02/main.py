from machine import Pin
from time import sleep

led = Pin(15, Pin.OUT)

while True:
    led.value(1)
    print("LED encendido")
    sleep(1)
    led.value(0)
    print("LED apagado")
    sleep(1)
