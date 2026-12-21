import * as React from 'react';
import { type ControlHeaderProps } from '@elementor/editor-controls';
import { Switch } from '@elementor/ui';

import { setPartEnabled, usePartEnabled } from './part-toggle';
import { useRemovablePartFieldTargetContext } from './removable-part-field-target-context';

export function RemovablePartControlHeaderSwitch( { elementId, bind }: ControlHeaderProps ) {
	const context = useRemovablePartFieldTargetContext();

	if ( ! context?.target || context.target.elementId !== elementId || context.target.bind !== bind ) {
		return null;
	}

	return (
		<RemovablePartSwitch
			parentId={ context.parentId }
			part={ context.part }
			ariaLabel={ context.label }
		/>
	);
}

type SwitchProps = {
	parentId: ControlHeaderProps[ 'elementId' ];
	part: string;
	ariaLabel: string;
};

function RemovablePartSwitch( { parentId, part, ariaLabel }: SwitchProps ) {
	const enabled = usePartEnabled( parentId!, part );

	if ( ! parentId ) {
		return null;
	}

	return (
		<Switch
			size="small"
			checked={ enabled }
			onChange={ ( { target }: React.ChangeEvent< HTMLInputElement > ) => {
				setPartEnabled( parentId, part, target.checked );
			} }
			inputProps={ { 'aria-label': ariaLabel } }
		/>
	);
}