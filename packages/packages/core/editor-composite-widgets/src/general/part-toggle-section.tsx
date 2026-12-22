import * as React from 'react';
import { Section, useStateByElement } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { setPartEnabled, usePartEnabled } from './part-toggle';
import { PartToggleButton } from './part-toggle-button';

type Props = {
	parentId: ElementID;
	part: string;
	title: string;
	label: string;
	hasContent: boolean;
	children?: React.ReactNode;
};

export function PartToggleSection( { parentId, part, title, label, hasContent, children }: Props ) {
	const enabled = usePartEnabled( parentId, part );
	const [ , setIsOpen ] = useStateByElement( title, true );

	const togglePart = () => {
		if ( ! enabled ) {
			setIsOpen( true );
		}

		setPartEnabled( parentId, part, ! enabled );
	};

	return (
		<Section
			title={ title }
			defaultExpanded
			collapsible={ enabled && hasContent }
			muted={ ! enabled }
			headerAction={ <PartToggleButton enabled={ enabled } label={ label } onToggle={ togglePart } /> }
		>
			{ children }
		</Section>
	);
}
