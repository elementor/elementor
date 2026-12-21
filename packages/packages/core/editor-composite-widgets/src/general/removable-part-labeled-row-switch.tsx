import * as React from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { Stack, Switch } from '@elementor/ui';

import { setPartEnabled, usePartEnabled } from './part-toggle';
import { useRemovablePartFieldTargetContext } from './removable-part-field-target-context';

export function RemovablePartLabeledRowSwitch() {
	const context = useRemovablePartFieldTargetContext();

	if ( ! context || context.switchPlacement !== 'labeled-row' ) {
		return null;
	}

	const enabled = usePartEnabled( context.parentId, context.part );

	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlFormLabel>{ context.label }</ControlFormLabel>
			<Switch
				size="small"
				checked={ enabled }
				onChange={ ( { target }: React.ChangeEvent< HTMLInputElement > ) => {
					setPartEnabled( context.parentId, context.part, target.checked );
				} }
				inputProps={ { 'aria-label': context.label } }
			/>
		</Stack>
	);
}