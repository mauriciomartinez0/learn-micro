from machine import PWM, Pin
from time import sleep

servo = PWM(Pin(15), freq=50)

def mover(grados):
    us = 500 + grados * 1900 // 180
    servo.duty_ns(us * 1000)

while True:
    for grados in (0, 90, 180):
        mover(grados)
        print(grados, "grados")
        sleep(1)
