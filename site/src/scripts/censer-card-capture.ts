import { createCenserScene } from '../lib/censer/createCenserScene'

const shot = document.getElementById('card-shot')
const stage = document.querySelector<HTMLElement>('[data-stage]')
if (!shot || !stage) throw new Error('Missing capture mount')

createCenserScene(stage, { onSelect: () => {} }).applyHeroPose()

window.setTimeout(() => {
  shot.dataset.ready = 'true'
}, 2800)