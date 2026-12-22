import alDia from '../assets/gota/al-dia.webp'
import atenta from '../assets/gota/atenta.webp'
import avatar from '../assets/gota/avatar.webp'
import hola from '../assets/gota/hola.webp'
import logrado from '../assets/gota/logrado.webp'
import pensando from '../assets/gota/pensando.webp'
import verificando from '../assets/gota/verificando.webp'
import plazoAzul from '../assets/gota/plazo-azul.webp'
import plazoNaranja from '../assets/gota/plazo-naranja.webp'
import plazoRojo from '../assets/gota/plazo-rojo.webp'
import avatarAzul from '../assets/gota/avatar-azul.webp'
import avatarNaranja from '../assets/gota/avatar-naranja.webp'
import avatarRojo from '../assets/gota/avatar-rojo.webp'
import avatarAlerta from '../assets/gota/avatar-alerta.webp'

// «Yaku», la gotita con khipu de YakuKhipu. Es decorativa: el texto de al lado da el significado.

const POSES = {
  hola,
  'al-dia': alDia,
  atenta,
  pensando,
  verificando,
  logrado,
  avatar,
  'plazo-azul': plazoAzul,
  'plazo-naranja': plazoNaranja,
  'plazo-rojo': plazoRojo,
  'avatar-azul': avatarAzul,
  'avatar-naranja': avatarNaranja,
  'avatar-rojo': avatarRojo,
  'avatar-alerta': avatarAlerta,
}

export type PoseGotita = keyof typeof POSES

export function Gotita({
  pose,
  alto = 120,
  animada = true,
  className = '',
}: {
  pose: PoseGotita
  alto?: number
  animada?: boolean
  className?: string
}) {
  return (
    <img
      src={POSES[pose]}
      alt=""
      aria-hidden="true"
      height={alto}
      style={{ height: alto, width: 'auto' }}
      className={`gotita gotita--${pose}${animada ? ' gotita--animada' : ''} ${className}`.trim()}
      draggable={false}
    />
  )
}
