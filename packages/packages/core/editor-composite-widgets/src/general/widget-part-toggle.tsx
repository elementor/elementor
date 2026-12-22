import * as React from 'react';
import { createContext, useContext, useState } from 'react';
import { type ElementID } from '@elementor/editor-elements';

import { setPartEnabled, usePartEnabled } from './part-toggle';
import { PartToggleButton, PartToggleRow } from './part-toggle-button';

export type WidgetPartTogglePlacement = 'field' | 'group';

type FieldPartToggle = {
	label: string;
	button: React.ReactNode;
};

const FieldPartToggleContext = createContext< FieldPartToggle | null >( null );

export function useFieldPartToggle(): FieldPartToggle | null {
	return useContext( FieldPartToggleContext );
}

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
	const [ refocusWhenEnabled, setRefocusWhenEnabled ] = useState< boolean | null >( null );

	const togglePart = ( isKeyboardActivation: boolean ) => {
		setRefocusWhenEnabled( placement === 'field' && isKeyboardActivation ? ! enabled : null );
		setPartEnabled( parentId, part, ! enabled );
	};

	const button = (
		<PartToggleButton
			enabled={ enabled }
			label={ label }
			onToggle={ togglePart }
			shouldTakeFocus={ refocusWhenEnabled === enabled }
			onFocus={ () => setRefocusWhenEnabled( null ) }
		/>
	);

	if ( placement === 'field' && enabled ) {
		return (
			<FieldPartToggleContext.Provider value={ { label, button } }>{ children }</FieldPartToggleContext.Provider>
		);
	}

	return (
		<>
			<PartToggleRow enabled={ enabled } label={ label } button={ button } />
			{ enabled ? children : null }
		</>
	);
}
