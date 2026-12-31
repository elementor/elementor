import * as React from 'react';
import { createContext, useContext } from 'react';
import { ControlFormLabel, Repeater, type RepeaterItem, type SetRepeaterValuesMeta } from '@elementor/editor-controls';
import { type ElementID, updateElementEditorSettings, useElementEditorSettings } from '@elementor/editor-elements';
import { type CreateOptions } from '@elementor/editor-props';
import { Stack, TextField } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { ItemPreviewToggle } from '../initial-state/item-preview-toggle';
import { type CompositeWidgetPartField, type CompositeWidgetRepeater } from '../types';
import { getRemovablePart, isRemovablePart } from './general-fields';
import { usePartEnabled } from './part-toggle';
import { addRepeaterItem, duplicateRepeaterItems, moveRepeaterItem, removeRepeaterItems } from './repeater-actions';
import { useRemovablePart } from './use-removable-part';
import { type RepeaterItemValue, useRepeaterItems } from './use-repeater-items';
import { useWidgetDefinition } from './use-widget-definition';
import { useWidgetPartElements, type WidgetPartElement } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';

type Props = {
	rootId: ElementID;
	repeater: CompositeWidgetRepeater;
	followers: CompositeWidgetRepeater[];
};

const DEFAULT_MIN_ITEMS = 0;

const RepeaterContext = createContext< Props | null >( null );

function useRepeaterContext(): Props {
	const context = useContext( RepeaterContext );

	if ( ! context ) {
		throw new Error( 'useRepeaterContext must be used within a WidgetRepeater' );
	}

	return context;
}

export function WidgetRepeater( { rootId, repeater, followers }: Props ) {
	const items = useRepeaterItems( rootId, repeater );
	const min = repeater.min ?? DEFAULT_MIN_ITEMS;
	const maxItemsMessage = getMaxItemsMessage( repeater, items.length );
	const isAtMax = undefined !== maxItemsMessage;
	const definition = useWidgetDefinition( rootId );
	const isContainerPresent = usePartEnabled( rootId, repeater.container );
	const isContainerEnabled =
		isContainerPresent || ! definition || ! isRemovablePart( definition, repeater.container );
	const hasInitialState = definition?.initial_states?.some( ( { part } ) =>
		[ repeater, ...followers ].some( ( { item } ) => item === part )
	);
	const actionArgs = { rootId, repeater, followers };

	const setValues = (
		_values: RepeaterItem< RepeaterItemValue >[],
		_options: CreateOptions,
		meta?: SetRepeaterValuesMeta< RepeaterItem< RepeaterItemValue > >
	) => {
		const action = meta?.action;

		if ( action?.type === 'add' ) {
			addRepeaterItem( actionArgs );
		}

		if ( action?.type === 'duplicate' ) {
			duplicateRepeaterItems( { ...actionArgs, itemIds: action.payload.map( ( { item } ) => item.id ) } );
		}

		if ( action?.type === 'remove' ) {
			removeRepeaterItems( { ...actionArgs, itemIds: action.payload.map( ( { item } ) => item.id ) } );
		}

		if ( action?.type === 'reorder' ) {
			moveRepeaterItem( { ...actionArgs, ...action.payload } );
		}
	};

	return (
		<RepeaterContext.Provider value={ { rootId, repeater, followers } }>
			<Repeater
				label={ __( 'Items', 'elementor' ) }
				values={ items }
				setValues={ setValues }
				showToggle={ false }
				showRemove={ isContainerEnabled && items.length > min }
				showDuplicate={ isContainerEnabled && ! isAtMax }
				disableAddItemButton={ isAtMax || ! isContainerEnabled }
				addButtonInfotipContent={ maxItemsMessage }
				adornment={ () => null }
				itemSettings={ {
					getId: ( { item } ) => item.id,
					initialValues: { id: '' },
					Label: ItemLabel,
					Content: ItemFields,
					Icon: () => null,
					actions: ( { id } ) => hasInitialState && <ItemPreviewToggle rootId={ rootId } itemId={ id } />,
				} }
			/>
		</RepeaterContext.Provider>
	);
}

function getMaxItemsMessage( repeater: CompositeWidgetRepeater, itemCount: number ): string | undefined {
	const { max } = repeater;

	if ( undefined === max || itemCount < max ) {
		return undefined;
	}

	/* translators: %d: The maximum number of items. */
	return sprintf( __( 'You can add up to %d items.', 'elementor' ), max );
}

function ItemLabel( { value, index }: { value: RepeaterItemValue; index: number } ) {
	const editorSettings = useElementEditorSettings( value.id );

	/* translators: %d: The item's position in the list. */
	return <span>{ editorSettings?.title || sprintf( __( 'Item %d', 'elementor' ), index + 1 ) }</span>;
}

function ItemName( { value }: { value: RepeaterItemValue } ) {
	const editorSettings = useElementEditorSettings( value.id );

	return (
		<Stack gap={ 1 }>
			<ControlFormLabel>{ __( 'Name', 'elementor' ) }</ControlFormLabel>
			<TextField
				size="tiny"
				value={ editorSettings?.title ?? '' }
				onChange={ ( { target }: React.ChangeEvent< HTMLInputElement > ) => {
					updateElementEditorSettings( { elementId: value.id, settings: { title: target.value } } );
				} }
			/>
		</Stack>
	);
}

function ItemFields( { value }: { value: RepeaterItemValue } ) {
	const { rootId, repeater, followers } = useRepeaterContext();
	const position = useRepeaterItems( rootId, repeater ).findIndex( ( { id } ) => id === value.id );

	return (
		<Stack p={ 2 } gap={ 1.5 }>
			<ItemName value={ value } />
			<ItemPartFields itemId={ value.id } fields={ repeater.item_fields } />
			{ followers.map( ( follower ) => (
				<LinkedItemFields
					key={ follower.repeater }
					rootId={ rootId }
					follower={ follower }
					position={ position }
				/>
			) ) }
		</Stack>
	);
}

type LinkedItemFieldsProps = {
	rootId: ElementID;
	follower: CompositeWidgetRepeater;
	position: number;
};

function LinkedItemFields( { rootId, follower, position }: LinkedItemFieldsProps ) {
	const linkedItem = useRepeaterItems( rootId, follower )[ position ];

	return linkedItem ? <ItemPartFields itemId={ linkedItem.id } fields={ follower.item_fields } /> : null;
}

type ItemPartFieldsProps = {
	itemId: ElementID;
	fields: CompositeWidgetPartField[];
};

function ItemPartFields( { itemId, fields }: ItemPartFieldsProps ) {
	const partElements = useWidgetPartElements(
		itemId,
		fields.map( ( { target } ) => target.part )
	);

	return (
		<>
			{ fields.map( ( field, index ) => (
				<ItemField
					key={ index }
					itemId={ itemId }
					field={ field }
					partElement={ partElements[ field.target.part ] ?? null }
				/>
			) ) }
		</>
	);
}

type ItemFieldProps = {
	itemId: ElementID;
	field: CompositeWidgetPartField;
	partElement: WidgetPartElement | null;
};

function ItemField( { itemId, field, partElement }: ItemFieldProps ) {
	const removable = useRemovablePart( itemId, getRemovablePart( field ), field.label );

	return <WidgetGeneralField field={ field } partElement={ partElement } removable={ removable } />;
}
