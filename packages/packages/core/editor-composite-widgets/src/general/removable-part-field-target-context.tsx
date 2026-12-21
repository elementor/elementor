import * as React from 'react';
import { createContext, useContext, useMemo, useState } from 'react';
import { type ElementID } from '@elementor/editor-elements';
import { type PropKey } from '@elementor/editor-props';

import { type RemovablePartFieldSwitchPlacement } from './removable-part-field-switch-placement';

export type RemovablePartFieldTarget = {
	elementId: ElementID;
	bind: PropKey;
};

type RemovablePartFieldTargetContextValue = {
	parentId: ElementID;
	part: string;
	label: string;
	switchPlacement: RemovablePartFieldSwitchPlacement | null;
	target: RemovablePartFieldTarget | null;
	setSwitchPlacement: ( placement: RemovablePartFieldSwitchPlacement | null ) => void;
	setTarget: ( target: RemovablePartFieldTarget | null ) => void;
};

const RemovablePartFieldTargetContext = createContext< RemovablePartFieldTargetContextValue | null >( null );

type ProviderProps = {
	parentId: ElementID;
	part: string;
	label: string;
	children: React.ReactNode;
};

export function RemovablePartFieldTargetProvider( { parentId, part, label, children }: ProviderProps ) {
	const [ target, setTarget ] = useState< RemovablePartFieldTarget | null >( null );
	const [ switchPlacement, setSwitchPlacement ] = useState< RemovablePartFieldSwitchPlacement | null >( null );
	const value = useMemo(
		() => ( { parentId, part, label, switchPlacement, target, setSwitchPlacement, setTarget } ),
		[ parentId, part, label, switchPlacement, target ]
	);

	return <RemovablePartFieldTargetContext.Provider value={ value }>{ children }</RemovablePartFieldTargetContext.Provider>;
}

export function useRemovablePartFieldTargetContext(): RemovablePartFieldTargetContextValue | null {
	return useContext( RemovablePartFieldTargetContext );
}