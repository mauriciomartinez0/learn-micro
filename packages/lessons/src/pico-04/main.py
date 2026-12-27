from machine import ADC, PWM, Pin
from time import sleep

perilla = ADC(26)
led = PWM(Pin(15), freq=1000)

while True:
    lectura = perilla.read_u16()
    led.duty_u16(lectura)
    print(lectura * 100 // 65535, "%")
    sleep(0.1)
