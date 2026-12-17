import { Editor, Transforms } from 'slate'
import { ReactEditor, useSlateStatic } from 'slate-react'
import { Box, Button, Menu } from '@contentful/f36-components'
import { ChevronDownIcon } from '@contentful/f36-icons'

import { calculatorToken } from '@island.is/tax-calculators'

import type { CalculatorTokenOption } from '../tokens'
import * as styles from './CalculatorEditor.css'

const GROUPS = [
  { source: 'input', title: 'Inputs' },
  { source: 'output', title: 'Results' },
] as const

export const InsertValueMenu = ({
  options,
  targetLabel,
}: {
  options: CalculatorTokenOption[]
  targetLabel: string
}) => {
  const editor = useSlateStatic()

  const insert = (option: CalculatorTokenOption) => {
    if (!editor.selection) {
      Transforms.select(editor, Editor.end(editor, []))
    }
    Transforms.insertText(editor, calculatorToken(option.source, option.key))
    setTimeout(() => ReactEditor.focus(editor), 0)
  }

  return (
    <Box className={styles.toolbarEnd}>
      <Menu>
        <Menu.Trigger>
          <Button
            size="small"
            variant="secondary"
            endIcon={<ChevronDownIcon />}
            aria-label={`Insert value into ${targetLabel}`}
          >
            Insert value
          </Button>
        </Menu.Trigger>
        <Menu.List>
          {GROUPS.map((group) => {
            const items = options.filter(
              (o) => o.source === group.source && o.placed,
            )
            if (items.length === 0) return null
            return [
              <Menu.SectionTitle key={group.source}>
                {group.title}
              </Menu.SectionTitle>,
              ...items.map((option) => (
                <Menu.Item
                  key={`${option.source}.${option.key}`}
                  onClick={() => insert(option)}
                >
                  {option.label}
                </Menu.Item>
              )),
            ]
          })}
        </Menu.List>
      </Menu>
    </Box>
  )
}
