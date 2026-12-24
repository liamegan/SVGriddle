<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from "vue"

/**
 * A live example, from `examples/<src>.js`. The module's default export takes
 * an SVG element to draw into, and an element to put controls in:
 *
 *   export default (svg, controls) => { ... }
 *
 * It's only run once it's near the screen.
 */
type Setup = (svg: SVGSVGElement, controls: HTMLElement) => void

const props = withDefaults(
  defineProps<{ src: string; label: string; height?: number }>(),
  { height: 400 }
)

const modules = import.meta.glob<{ default: Setup }>("../../../examples/*.js")

const root = ref<HTMLElement>()
const svg = ref<SVGSVGElement>()
const controls = ref<HTMLElement>()
const message = ref("")
let observer: IntersectionObserver | null = null

const run = async () => {
  try {
    const load = modules[`../../../examples/${props.src}.js`]
    if (!load) throw new Error(`there's no example called ${props.src}`)
    const { default: setup } = await load()
    if (svg.value && controls.value) setup(svg.value, controls.value)
  } catch (error) {
    message.value = error instanceof Error ? error.message : String(error)
    console.error(error)
  }
}

onMounted(() => {
  observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      observer?.disconnect()
      run()
    },
    { rootMargin: "300px 0px" }
  )
  observer.observe(root.value!)
})

onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <figure ref="root" class="example">
    <div class="example__stage" :style="{ height: `${height}px` }">
      <svg ref="svg" role="img" :aria-label="label" />
    </div>
    <p v-if="message" class="example__message">
      The example couldn't run: {{ message }}
    </p>
    <div v-once ref="controls" class="example__controls" />
  </figure>
</template>
