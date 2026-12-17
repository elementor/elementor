import * as React from 'react';
import { createContext, type PropsWithChildren, useContext } from 'react';
import { type ElementID, getElementSettings, updateElementSettings } from '@elementor/editor-elements';
import { type Props } from '@elementor/editor-props';

export type SettingsFieldStore = {
	read: ( id: ElementID, keys: string[] ) => Props;
	write: ( id: ElementID, props: Props ) => void;
};

const elementSettingsStore: SettingsFieldStore = {
	read: ( id, keys ) => getElementSettings( id, keys ) as Props,
	write: ( id, props ) => updateElementSettings( { id, props, withHistory: false } ),
};

const Context = createContext< SettingsFieldStore >( elementSettingsStore );

type ProviderProps = PropsWithChildren< {
	store: SettingsFieldStore;
} >;

export function SettingsFieldStoreProvider( { children, store }: ProviderProps ) {
	return <Context.Provider value={ store }>{ children }</Context.Provider>;
}

export function useSettingsFieldStore() {
	return useContext( Context );
}
