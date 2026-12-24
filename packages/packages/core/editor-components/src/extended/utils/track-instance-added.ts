import { useEffect } from 'react';
import { ELEMENT_ADDED_EVENT, type ElementAddedEvent } from '@elementor/editor-canvas';
import { type V1Element, type V1ElementData } from '@elementor/editor-elements';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { registerDataHook } from '@elementor/editor-v1-adapters';
import { __getState as getState } from '@elementor/store';

import { selectComponentByUid, selectCreatedThisSession } from '../../store/store';
import { type ExtendedWindow } from '../../types';
import { type ExecutedBy, trackComponentEvent } from '../../utils/tracking';

type AddMethod = 'click' | 'drag';

let pendingAddMethod: AddMethod | undefined;

export function markComponentAddMethod( addMethod: AddMethod ) {
	pendingAddMethod = addMethod;
}

export function clearComponentAddMethod() {
	pendingAddMethod = undefined;
}

export function TrackInstanceAdded() {
	useEffect( () => {
		window.addEventListener( ELEMENT_ADDED_EVENT, onElementAddedEvent );

		registerDataHook( 'after', 'preview/drop', ( _args: unknown, element: V1Element ) => {
			if ( ! ( element?.model?.get( 'widgetType' ) === 'e-component' ) ) {
				return;
			}

			const elementData = element.model.toJSON() as V1ElementData;
			onElementAdded( elementData, 'user' );
		} );

		return () => {
			window.removeEventListener( ELEMENT_ADDED_EVENT, onElementAddedEvent );
		};
	}, [] );

	return null;
}

function onElementAddedEvent( event: Event ) {
	const { element, executedBy } = ( event as CustomEvent< ElementAddedEvent > ).detail;
	onElementAdded( element, executedBy );
}

function onElementAdded( element: V1ElementData, executedBy: ExecutedBy ) {
	if ( ! ( element?.widgetType === 'e-component' ) ) {
		return;
	}

	const editorSettings = element.editor_settings;
	const componentUID = editorSettings?.component_uid;
	const componentName = selectComponentByUid?.( getState(), componentUID ?? '' )?.name;
	const instanceId = element.id;

	const createdThisSession = selectCreatedThisSession( getState() );
	const isSameSessionReuse = componentUID && createdThisSession.includes( componentUID );

	const eventsManagerConfig = ( window as unknown as ExtendedWindow ).elementorCommon.eventsManager.config;
	const { locations, secondaryLocations } = eventsManagerConfig;
	const componentPanelLocation = isEditorExperienceEnabled()
		? { location: locations.sidebar, secondary_location: secondaryLocations.componentsPanel }
		: { location: locations.widgetPanel, secondary_location: secondaryLocations.componentsTab };

	let eventData: Record< string, unknown > = {
		// TODO: remove `source` in version 4.4.0
		source: executedBy,
		executedBy,
		instance_id: instanceId,
		component_uid: componentUID,
		component_name: componentName,
		is_same_session_reuse: isSameSessionReuse,
	};

	if ( executedBy !== 'mcp_tool' ) {
		eventData = {
			...eventData,
			...componentPanelLocation,
			add_method: pendingAddMethod,
		};
		clearComponentAddMethod();
	}

	trackComponentEvent( {
		action: 'instanceAdded',
		...eventData,
	} );
}
