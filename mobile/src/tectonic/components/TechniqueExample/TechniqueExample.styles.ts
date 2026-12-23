import { StyleSheet } from 'react-native-unistyles'

export const styles = StyleSheet.create((theme) => ({
  well: { alignItems: 'center', backgroundColor: theme.colors.background },
  frame: { width: theme.size.preview, height: theme.size.preview, alignItems: 'center', justifyContent: 'center' },
}))
