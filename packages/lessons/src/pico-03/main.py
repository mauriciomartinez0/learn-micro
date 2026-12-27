from machine import Pin
from time import sleep

boton = Pin(14, Pin.IN, Pin.PULL_UP)
led = Pin(15, Pin.OUT)
antes = 1

while True:
    ahora = boton.value()
    if ahora != antes:
        if ahora == 0:
            led.value(1)
            print("Pulsado")
        else:
            led.value(0)
            print("Suelto")
        antes = ahora
    sleep(0.02)
