//! Lo que Learn Micro necesita y la ABI de esp32sim no expone: estado de un pin, PWM, voltaje y HC-SR04.
use super::Emu;
use esp32::board::learn::{ECHO, ECHO_US, TRIG};
use std::sync::atomic::Ordering::Relaxed;

/// Los pull de los pines RTC no están en IO_MUX sino en RTC_IO (rtc_io_reg.h de ESP-IDF): (registro, bit de RUE).
/// RDE es el bit siguiente.
fn rtc_pull(pin: u32) -> Option<(u32, u32)> {
    Some(match pin {
        25 => (0x84, 27), 26 => (0x88, 27), 32 => (0x8c, 22), 33 => (0x8c, 27),
        4 => (0x94, 27), 0 => (0x98, 27), 2 => (0x9c, 27), 15 => (0xa0, 27),
        13 => (0xa4, 27), 12 => (0xa8, 27), 14 => (0xac, 27), 27 => (0xb0, 27),
        _ => return None,
    })
}

/// Bits: 0 nivel de salida, 1 es salida, 2 pull-up, 3 pull-down.
/// # Safety
/// `e` debe venir de `esp32sim_new` y estar vivo, sin otro acceso a la vez (igual en las demás).
#[no_mangle]
pub unsafe extern "C" fn lm_pin(e: *mut Emu, pin: u32) -> u32 {
    let e = unsafe { &mut *e };
    let bus = e.m.bus();
    let Some(s) = bus.gpio_state(pin as u8) else { return 0 };
    let pulls = match rtc_pull(pin) {
        Some((reg, rue)) => bus.read32_unpriced(0x3ff4_8400 + reg).map_or(0, |v| v >> rue & 3),
        None => u32::from(s.pull_up) | u32::from(s.pull_down) << 1,
    };
    u32::from(s.output) | u32::from(s.output_enable) << 1 | pulls << 2
}
/// Frecuencia del PWM que sale por el pin; 0 si no hay.
/// # Safety
/// Ver `lm_pin`.
#[no_mangle]
pub unsafe extern "C" fn lm_pwm_hz(e: *mut Emu, pin: u32) -> f64 { let e = unsafe { &mut *e }; e.m.bus().pwm_output(pin as u8).map_or(0.0, |p| p.0) }
/// Ciclo útil de ese PWM, de 0 a 1.
/// # Safety
/// Ver `lm_pin`.
#[no_mangle]
pub unsafe extern "C" fn lm_pwm_duty(e: *mut Emu, pin: u32) -> f64 { let e = unsafe { &mut *e }; e.m.bus().pwm_output(pin as u8).map_or(0.0, |p| f64::from(p.1) / 65535.0) }
/// Lectura cruda (0 a 4095) de un pin analógico; la curva de voltaje la pone quien llama.
/// # Safety
/// Ver `lm_pin`.
#[no_mangle]
pub unsafe extern "C" fn lm_adc(e: *mut Emu, pin: u32, raw: u32) { let e = unsafe { &mut *e }; e.m.bus().adc_set_raw(pin as u8, raw.min(4095) as u16); }
/// Fuerza el nivel de una entrada. (La documentación de v0.5.0 habla de un mensaje `gpio`, pero el código no lo atiende.)
/// # Safety
/// Ver `lm_pin`.
#[no_mangle]
pub unsafe extern "C" fn lm_input(e: *mut Emu, pin: u32, level: u32) { let e = unsafe { &mut *e }; e.m.bus().gpio_set_input(pin as u8, level != 0); }
/// Deja el pin al aire: manda su pull, si lo tiene.
/// # Safety
/// Ver `lm_pin`.
#[no_mangle]
pub unsafe extern "C" fn lm_release(e: *mut Emu, pin: u32) { let e = unsafe { &mut *e }; e.m.bus().gpio_release_input(pin as u8); }
/// Conecta un HC-SR04 (o lo quita con 255, 255); `us` es lo que dura el eco.
#[no_mangle]
pub extern "C" fn lm_hcsr04(trig: u32, echo: u32, us: u32) { TRIG.store(trig, Relaxed); ECHO.store(echo, Relaxed); ECHO_US.store(us, Relaxed); }
