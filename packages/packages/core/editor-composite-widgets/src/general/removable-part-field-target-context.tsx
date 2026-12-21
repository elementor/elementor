import * as React from 'react';
import { createContext, useContext } from 'react';
import { type ElementID } from '@elementor/editor-elements';
import { type PropKey } from '@elementor/editor-props';

export type RemovablePartFieldTarget = {
	elementId: ElementID;
	bind: PropKey;
};

type RemovablePartFieldTargetContextValue = {
	parentId: ElementID;
	part: string;
	label: string;
	target: RemovablePartFieldTarget | null;
};

const RemovablePartFieldTargetContext = createContext< RemovablePartFieldTargetContextValue | null >( null );

type ProviderProps = RemovablePartFieldTargetContextValue & {
	children: React.ReactNode;
};

export function RemovablePartFieldTargetProvider( { children, ...value }: ProviderProps ) {
	return (
		<RemovablePartFieldTargetContext.Provider value={ value }>
			{ children }
		</RemovablePartFieldTargetContext.Provider>
	);
}

export function useRemovablePartFieldTargetContext(): RemovablePartFieldTargetContextValue | null {
	return useContext( RemovablePartFieldTargetContext );
}
