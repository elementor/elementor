import * as React from 'react';
import { type ElementID } from '@elementor/editor-elements';

import { PartEnabledRow } from './part-enabled-switch';
import { usePartEnabled } from './part-toggle';
import { RemovablePartFieldTargetProvider } from './removable-part-field-target-context';

export type WidgetPartTogglePlacement = 'field' | 'group';

type Props = {
	parentId: ElementID;
	part: string | null;
	label: string;
	placement?: WidgetPartTogglePlacement;
	children?: React.ReactNode;
};

export function WidgetPartToggle( { part, children, ...props }: Props ) {
	if ( ! part ) {
		return <>{ children }</>;
	}

	return (
		<RemovablePartToggle part={ part } { ...props }>
			{ children }
		</RemovablePartToggle>
	);
}

function RemovablePartToggle( { parentId, part, label, placement = 'group', children }: Props & { part: string } ) {
	const enabled = usePartEnabled( parentId, part );

	if ( placement === 'field' && enabled ) {
		return (
			<RemovablePartFieldTargetProvider parentId={ parentId } part={ part } label={ label } target={ null }>
				{ children }
			</RemovablePartFieldTargetProvider>
		);
	}

	return (
		<>
			<PartEnabledRow parentId={ parentId } part={ part } label={ label } />
			{ enabled ? children : null }
		</>
	);
}
