import { render, renderHook, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import type { FeatureFlag } from '@/constants/featureFlags.constants'
import { FeatureFlagsContext } from '@/hooks/useFeatureFlags'
import { useFeatureFlag } from '@/hooks/useFeatureFlag'
import { FeatureGate } from './FeatureGate'

const withFlags = (...flags: FeatureFlag[]) =>
  function Wrapper({ children }: { children: React.ReactNode }) {
    return <FeatureFlagsContext value={new Set(flags)}>{children}</FeatureFlagsContext>
  }

describe('useFeatureFlag', () => {
  it('is off without a provider', () => {
    expect(renderHook(() => useFeatureFlag('tectonic')).result.current).toBe(false)
  })

  it('is on when the provider lists the flag', () => {
    const { result } = renderHook(() => useFeatureFlag('tectonic'), { wrapper: withFlags('tectonic') })
    expect(result.current).toBe(true)
  })
})

describe('FeatureGate', () => {
  it('shows the fallback while the flag is off', () => {
    render(
      <FeatureGate flag="tectonic" fallback={<Text>off</Text>}>
        <Text>on</Text>
      </FeatureGate>,
    )
    expect(screen.getByText('off')).toBeTruthy()
    expect(screen.queryByText('on')).toBeNull()
  })

  it('shows nothing without a fallback while the flag is off', () => {
    render(
      <FeatureGate flag="tectonic">
        <Text>on</Text>
      </FeatureGate>,
    )
    expect(screen.queryByText('on')).toBeNull()
  })

  it('shows the children when the flag is on', () => {
    render(
      <FeatureGate flag="tectonic" fallback={<Text>off</Text>}>
        <Text>on</Text>
      </FeatureGate>,
      { wrapper: withFlags('tectonic') },
    )
    expect(screen.getByText('on')).toBeTruthy()
    expect(screen.queryByText('off')).toBeNull()
  })
})
