import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { Pressable, Text } from 'react-native'
import type { GameType } from '@sudoku/core'
import { BottomSheet } from '@/components/BottomSheet'
import { useConfirmReplace } from '@/hooks/useConfirmReplace'
import { ConfirmReplaceProvider, ReplaceQuestionHost } from './ConfirmReplace'

const answers = jest.fn()

function Ask({ game }: { game: GameType }) {
  const confirm = useConfirmReplace()
  return <Pressable testID="ask" onPress={() => void confirm(game).then(answers)} />
}

const renderAsk = (game: GameType = 'sudoku') =>
  render(
    <ConfirmReplaceProvider>
      <Ask game={game} />
    </ConfirmReplaceProvider>,
  )

// The answer arrives after the sheet closes, which reaches the JS thread through a microtask.
const press = async (testID: string) => {
  await act(async () => fireEvent.press(screen.getByTestId(testID, { includeHiddenElements: true })))
  // The close animation starts in an effect of the press, so its end needs a second turn.
  await act(async () => jest.runAllTicks())
}

beforeEach(() => jest.useFakeTimers())

afterEach(() => {
  jest.useRealTimers()
  answers.mockClear()
})

it('asks before the game in progress ends', async () => {
  renderAsk()
  expect(screen.queryByTestId('replace-question')).toBeNull()
  await press('ask')
  expect(screen.getByRole('header', { name: 'Start a new Sudoku game?' })).toBeTruthy()
  expect(screen.getByText('Your current Sudoku game ends.')).toBeTruthy()
  await press('replace-confirm')
  expect(answers).toHaveBeenCalledWith(true)
  expect(screen.queryByTestId('replace-question')).toBeNull()
})

it.each(['replace-cancel', 'replace-backdrop'])('answers no on %s', async (target) => {
  renderAsk()
  await press('ask')
  await press(target)
  expect(answers).toHaveBeenCalledWith(false)
  expect(screen.queryByTestId('replace-question')).toBeNull()
})

it('names the game that the new game replaces', async () => {
  renderAsk('tectonic')
  await press('ask')
  expect(screen.getByRole('header', { name: 'Start a new Tectonic game?' })).toBeTruthy()
})

it('shows one question, inside the open sheet, because iOS shows no second modal beside it', async () => {
  function Sheet() {
    const [open, setOpen] = useState(true)
    return (
      <BottomSheet visible={open} title="Pick" testID="pick" onClose={() => setOpen(false)}>
        <ReplaceQuestionHost />
        <Text>levels</Text>
      </BottomSheet>
    )
  }
  render(
    <ConfirmReplaceProvider>
      <Ask game="sudoku" />
      <Sheet />
    </ConfirmReplaceProvider>,
  )
  await press('ask')
  expect(screen.getAllByTestId('replace-question', { includeHiddenElements: true })).toHaveLength(1)
  let node = screen.getByTestId('replace-question', { includeHiddenElements: true }).parent
  while (node !== null && node.props.testID !== 'pick') node = node.parent
  expect(node).not.toBeNull()
  await press('replace-cancel')
  expect(answers).toHaveBeenCalledWith(false)
})
