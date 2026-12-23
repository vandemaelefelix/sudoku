import type { ReactNode } from 'react'
import { View } from 'react-native'
import { SectionHeading } from '@/components/SectionHeading'
import { styles } from './StatSection.styles'

type StatSectionProps = { title: string; note?: string; children: ReactNode }

/** A group of rows under a section heading. */
export function StatSection({ title, note, children }: StatSectionProps) {
  return (
    <View style={styles.section}>
      <SectionHeading title={title} hint={note}>
        {/* The rows carry their own spacing, so they take no gap of the heading. */}
        <View>{children}</View>
      </SectionHeading>
    </View>
  )
}
