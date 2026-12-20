import * as React from 'react';
import { ControlFormLabel } from '@elementor/editor-controls';
import { type ElementID } from '@elementor/editor-elements';
import { Stack, Switch } from '@elementor/ui';

import { setPartEnabled, usePartEnabled } from './part-toggle';

type Props = {
	parentId: ElementID;
	part: string;
	label: string;
	children?: React.ReactNode;
};

export function WidgetPartToggle( { parentId, part, label, children }: Props ) {
	const enabled = usePartEnabled( parentId, part );

	return (
		<>
			<Stack direction="row" alignItems="center" justifyContent="space-between" gap={ 2 }>
				<ControlFormLabel>{ label }</ControlFormLabel>
				<Switch
					size="small"
					checked={ enabled }
					onChange={ ( { target }: React.ChangeEvent< HTMLInputElement > ) => {
						setPartEnabled( parentId, part, target.checked );
					} }
					inputProps={ { 'aria-label': label } }
				/>
			</Stack>
			{ enabled ? children : null }
		</>
	);
}
