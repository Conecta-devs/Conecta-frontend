<script setup lang="ts">
import AgendaDetailsButton from '@/features/dashboard/components/AgendaDetailsButton.vue'
import calendarEvent from '@/features/dashboard/assets/agenda/calendar-event.svg'
import { formatDateTime } from '@/features/dashboard/utils/format'
import type { AgendaItem } from '@/features/dashboard/services/agenda'

defineProps<{
  item: AgendaItem
  /** Ações de edição/cancelamento ficam disponíveis só para quem organiza. */
  organizer: boolean
  cancelling?: boolean
}>()

defineEmits<{
  details: [item: AgendaItem]
  edit: [item: AgendaItem]
  cancel: [item: AgendaItem]
}>()

function kindLabel(item: AgendaItem): string {
  return item.kind === 'conversation' ? 'Roda de conversa' : 'Evento'
}

function formatLabel(item: AgendaItem): string {
  return item.format === 'in_person' ? 'Presencial' : 'Online'
}
</script>

<template>
  <article
    class="flex w-full flex-wrap items-center justify-between gap-6 rounded-card border border-traceline bg-white p-6 max-[620px]:p-5"
  >
    <div class="flex min-w-0 flex-1 flex-col gap-2.5">
      <div class="flex flex-wrap items-center gap-2">
        <span class="rounded-md bg-traceline px-2.5 py-1.5 text-h6 font-medium text-co-blue">
          {{ kindLabel(item) }}
        </span>
        <span class="rounded-md bg-s-coral px-2.5 py-1.5 text-h6 font-medium text-co-blue">
          {{ formatLabel(item) }}
        </span>
      </div>

      <h3 class="break-words text-h3 font-semibold text-co-blue">
        {{ item.title }}
      </h3>

      <div class="flex items-center gap-2.5">
        <span class="relative block h-[15.804px] w-[14.222px] shrink-0 overflow-hidden">
          <img
            :src="calendarEvent"
            alt=""
            class="absolute inset-0 block h-full w-full max-w-none"
          />
        </span>
        <p class="text-h6 font-medium text-text-2">
          {{ formatDateTime(item.startsAt) }} – {{ formatDateTime(item.endsAt) }}
        </p>
      </div>

      <p class="text-h6 font-medium text-text-2">
        <template v-if="organizer"> Organizado por você </template>
        <template v-else-if="item.organizer?.name">
          Organizado por {{ item.organizer.name }}
        </template>
        <template v-else> Organizado por um estudante </template>
      </p>
    </div>

    <div
      class="flex shrink-0 flex-wrap items-center gap-2.5 max-[620px]:!grid max-[620px]:!w-full max-[620px]:grid-cols-2 max-[620px]:gap-2.5"
    >
      <AgendaDetailsButton class="max-[620px]:!w-full" @click="$emit('details', item)" />
      <button
        v-if="organizer"
        type="button"
        class="h-[50px] w-[150px] rounded-button border border-co-blue bg-co-white text-h5 font-medium text-co-blue transition-colors hover:bg-s-blue/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-co-blue max-[620px]:!w-full"
        @click="$emit('edit', item)"
      >
        Editar
      </button>
      <button
        v-if="organizer"
        type="button"
        class="h-[50px] w-[150px] rounded-button border border-co-coral bg-co-white text-h5 font-medium text-co-coral transition-colors hover:bg-s-coral focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-co-coral disabled:opacity-50 max-[620px]:col-span-2 max-[620px]:justify-self-center max-[620px]:!w-[calc(50%_-_5px)]"
        :disabled="cancelling"
        @click="$emit('cancel', item)"
      >
        {{ cancelling ? 'Cancelando...' : 'Cancelar' }}
      </button>
    </div>
  </article>
</template>
