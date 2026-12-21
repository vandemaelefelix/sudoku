import type { SkImage } from '@shopify/react-native-skia'
import { PaperCrop } from '@/gameKit/components/PaperCrop'
import { useIntl } from '@/i18n/hooks/useIntl'
import { cellPlace, columnOf, rowOf } from '@/utils/grid.utils'

type CellCropProps = {
  /** The flattened grid. Without it, the frame shows an empty square. */
  image: SkImage | undefined
  /** The cell index, row-major. */
  cell: number
  /** Pan the crop across the photo to a new cell. False: the crop jumps. */
  animate?: boolean
}

/** The paper cell as the camera saw it, cut from the flattened 9 x 9 grid. */
export function CellCrop({ image, cell, animate = false }: CellCropProps) {
  const intl = useIntl()
  return (
    <PaperCrop
      testID="cell-crop"
      image={image}
      cols={9}
      rows={9}
      at={{ x: columnOf(cell), y: rowOf(cell) }}
      label={intl.formatMessage({ id: 'scan.crop.label' }, cellPlace(cell))}
      animate={animate}
    />
  )
}
