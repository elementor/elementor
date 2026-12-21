import * as React from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { type ElementID } from '@elementor/editor-elements';
import { Stack, Switch } from '@elementor/ui';

import { setPartEnabled, usePartEnabled } from './part-toggle';

type Props = {
	parentId: ElementID;
	part: string;
	label: string;
};

export function PartEnabledSwitch( { parentId, part, label }: Props ) {
	const enabled = usePartEnabled( parentId, part );

	return (
		<Switch
			size="small"
			checked={ enabled }
			onChange={ ( { target }: React.ChangeEvent< HTMLInputElement > ) => {
				setPartEnabled( parentId, part, target.checked );
			} }
			inputProps={ { 'aria-label': label } }
		/>
	);
}

export function PartEnabledRow( props: Props ) {
	return (
		<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
			<ControlFormLabel>{ props.label }</ControlFormLabel>
			<PartEnabledSwitch { ...props } />
		</Stack>
	);
}
