import * as React from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { type ElementID } from '@elementor/editor-elements';
import { Stack, Switch } from '@elementor/ui';

import { setPartEnabled, usePartEnabled } from './part-toggle';
import { RemovablePartLabeledRowSwitch } from './removable-part-labeled-row-switch';
import { RemovablePartFieldTargetProvider } from './removable-part-field-target-context';

export type WidgetPartTogglePlacement = 'field' | 'group';

type Props = {
	parentId: ElementID;
	part: string;
	label: string;
	placement?: WidgetPartTogglePlacement;
	children?: React.ReactNode;
};

export function WidgetPartToggle( { parentId, part, label, placement = 'group', children }: Props ) {
	const enabled = usePartEnabled( parentId, part );
	const switchControl = (
		<Switch
			size="small"
			checked={ enabled }
			onChange={ ( { target }: React.ChangeEvent< HTMLInputElement > ) => {
				setPartEnabled( parentId, part, target.checked );
			} }
			inputProps={ { 'aria-label': label } }
		/>
	);

	if ( placement === 'field' ) {
		if ( ! enabled ) {
			return (
				<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
					<ControlFormLabel>{ label }</ControlFormLabel>
					{ switchControl }
				</Stack>
			);
		}

		return (
			<RemovablePartFieldTargetProvider parentId={ parentId } part={ part } label={ label }>
				<RemovablePartLabeledRowSwitch />
				{ children }
			</RemovablePartFieldTargetProvider>
		);
	}

	return (
		<>
			<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
				<ControlFormLabel>{ label }</ControlFormLabel>
				{ switchControl }
			</Stack>
			{ enabled ? children : null }
		</>
	);
}
