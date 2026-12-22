import * as React from 'react';
import { ControlHeaderEndProvider } from '@elementor/editor-controls';
import { Box, Stack } from '@elementor/ui';

import { PartToggleRow } from './part-toggle-button';
import { useFieldPartToggle } from './widget-part-toggle';

const CONTROL_TYPES_WITH_HEADER = [ 'inline-editing' ];

type PartToggleFieldProps = {
	controlType: string;
	children: React.ReactNode;
};

export function PartToggleField( { controlType, children }: PartToggleFieldProps ) {
	const partToggle = useFieldPartToggle();

	if ( ! partToggle ) {
		return <>{ children }</>;
	}

	if ( CONTROL_TYPES_WITH_HEADER.includes( controlType ) ) {
		return <ControlHeaderEndProvider content={ partToggle.button }>{ children }</ControlHeaderEndProvider>;
	}

	return (
		<Stack direction="row" alignItems="center" gap={ 1 }>
			<Box flexGrow={ 1 } minWidth={ 0 }>
				{ children }
			</Box>
			{ partToggle.button }
		</Stack>
	);
}

export function PendingPartToggleField() {
	const partToggle = useFieldPartToggle();

	if ( ! partToggle ) {
		return null;
	}

	return <PartToggleRow enabled label={ partToggle.label } button={ partToggle.button } />;
}
