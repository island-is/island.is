import { FormSystemField } from '@island.is/api/schema'
import { ApplicationState, Action } from '../../../lib'
import { Vehicle } from './Vehicle'
import { Dispatch } from 'react'
import { RealEstate } from './RealEstate'

interface Props {
  state?: ApplicationState
  item: FormSystemField
  valueIndex?: number
  dispatch?: Dispatch<Action>
  isPreview?: boolean
}
export const Asset = ({
  state,
  item,
  valueIndex,
  dispatch,
  isPreview = false,
}: Props) => {
  if (item?.fieldSettings?.assetType === 'VEHICLE') {
    return (
      <Vehicle
        state={state}
        populatedOptions={state?.populatedOptions?.[item.id]}
        item={item}
        valueIndex={valueIndex}
        dispatch={dispatch}
        isPreview={isPreview}
      />
    )
  } else if (item?.fieldSettings?.assetType === 'REAL_ESTATE') {
    return (
      <RealEstate
        populatedOptions={state?.populatedOptions?.[item.id]}
        item={item}
        valueIndex={valueIndex}
        dispatch={dispatch}
        isPreview={isPreview}
      />
    )
  }
}
