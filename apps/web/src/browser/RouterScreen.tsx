import type { RouterInfo, RouterInput } from '@netfixr/engine'
import { useState } from 'react'
import { RouterPage, type RouterEdit } from './RouterPage.tsx'

interface Props {
  readonly label: string
  readonly settings: RouterInfo
  /** Resolves to whether the settings were accepted. */
  readonly onSave: (input: RouterInput) => Promise<boolean>
}

/** The page of a router without a computer and its browser. Makes testing easier. */
export const RouterScreen = (props: Props) => {
  const [edit, setEdit] = useState<RouterEdit>({})

  return (
    <div className="browser">
      <div className="page">
        <RouterPage {...props} edit={edit} onEdit={setEdit} />
      </div>
    </div>
  )
}
