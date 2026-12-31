import * as React from 'react';
import { getContainer, getElementLabel, getElementType } from '@elementor/editor-elements';
import {
	escapedHtmlPropTypeUtil,
	getTagPropType,
	getTagPropTypeUtil,
	htmlV3PropTypeUtil,
	type PropType,
	type PropValue,
	stringPropTypeUtil,
} from '@elementor/editor-props';
import { __privateRunCommandSync as runCommandSync, getCurrentEditMode, undoable } from '@elementor/editor-v1-adapters';
import { __ } from '@wordpress/i18n';

import { isStructureLockInlineEditingAllowed } from '../../../structure-lock/inline-editing-gate';
import { ReplacementBase, TRIGGER_TIMING } from '../base';
import { CanvasInlineEditor } from './canvas-inline-editor';
import { isInlineEditingAllowed } from './inline-editing-eligibility';
import { INLINE_EDITING_PROPERTY_PER_TYPE } from './inline-editing-utils';

type TagPropType = PropType< 'tag' > & {
	settings?: {
		enum?: string[];
	};
};

const HISTORY_DEBOUNCE_WAIT = 800;

export default class InlineEditingReplacement extends ReplacementBase {
	private handlerAttached = false;
	private editing = false;
	private burstPrevValue: PropValue | null = null;
	private hasBurstPrevValue = false;
	private burstResetTimer: ReturnType< typeof setTimeout > | undefined;

	getReplacementKey() {
		return 'inline-editing';
	}

	static getTypes() {
		return Object.keys( INLINE_EDITING_PROPERTY_PER_TYPE );
	}

	isEditingModeActive() {
		return this.editing;
	}

	shouldRenderReplacement() {
		return this.isInlineEditingEligible() && getCurrentEditMode() === 'edit';
	}

	handleRenderInlineEditor = () => {
		if ( this.isEditingModeActive() || ! this.isInlineEditingEligible() || ! this.isAllowedByStructureLock() ) {
			return;
		}

		this.renderInlineEditor();
	};

	isAllowedByStructureLock() {
		const container = getContainer( this.id );

		return !! container && isStructureLockInlineEditingAllowed( container, this.getInlineEditablePropertyName() );
	}

	renderOnChange() {
		if ( this.isEditingModeActive() ) {
			return;
		}

		this.refreshView();
	}

	onDestroy() {
		this.resetInlineEditorRoot();
	}

	_beforeRender() {
		this.resetInlineEditorRoot();
	}

	_afterRender() {
		if ( this.isInlineEditingEligible() && ! this.handlerAttached ) {
			this.element.addEventListener( 'click', this.handleRenderInlineEditor );
			this.handlerAttached = true;
		}
	}

	originalMethodsToTrigger() {
		const before = this.isEditingModeActive() ? TRIGGER_TIMING.never : TRIGGER_TIMING.before;
		const after = this.isEditingModeActive() ? TRIGGER_TIMING.never : TRIGGER_TIMING.after;

		return {
			_beforeRender: before,
			_afterRender: after,
			renderOnChange: after,
			onDestroy: TRIGGER_TIMING.after,
			render: before,
		};
	}

	resetInlineEditorRoot() {
		this.element.removeEventListener( 'click', this.handleRenderInlineEditor );
		this.handlerAttached = false;
		this.reactRoot.render( null );
		this.editing = false;
	}

	unmountInlineEditor() {
		this.resetInlineEditorRoot();
		this.refreshView();
	}

	isInlineEditingEligible() {
		const settingKey = this.getInlineEditablePropertyName();
		const rawValue = this.getSetting( settingKey );

		return isInlineEditingAllowed( { rawValue, propTypeFromSchema: this.getInlineEditablePropType() } );
	}

	getInlineEditablePropertyName(): string {
		return INLINE_EDITING_PROPERTY_PER_TYPE[ this.type ] ?? '';
	}

	getInlineEditablePropType() {
		const propSchema = getElementType( this.type )?.propsSchema;
		const propertyName = this.getInlineEditablePropertyName();

		return propSchema?.[ propertyName ] ?? null;
	}

	getInlineEditablePropValue() {
		const prop = this.getInlineEditablePropType();
		const settingKey = this.getInlineEditablePropertyName();

		return this.getSetting( settingKey ) ?? prop?.default ?? null;
	}

	getExtractedContentValue() {
		const propValue = this.getInlineEditablePropValue();

		if ( escapedHtmlPropTypeUtil.isValid( propValue ) ) {
			return escapedHtmlPropTypeUtil.extract( propValue ) ?? '';
		}

		const extracted = htmlV3PropTypeUtil.extract( propValue );

		return stringPropTypeUtil.extract( extracted?.content ?? null ) ?? '';
	}

	createContentPropValue( value: string | null ): PropValue {
		const content = value || '';
		const propTypeKey = this.getInlineEditablePropTypeKey();

		if ( propTypeKey === htmlV3PropTypeUtil.key ) {
			return htmlV3PropTypeUtil.create( {
				content: stringPropTypeUtil.create( content ),
				children: [],
			} );
		}

		return escapedHtmlPropTypeUtil.create( content );
	}

	setContentValue( value: string | null ) {
		this.undoableSetContent( { valueToSave: this.createContentPropValue( value ) } );
	}

	private trackBurstPrevValue() {
		if ( ! this.hasBurstPrevValue ) {
			this.burstPrevValue = this.getInlineEditablePropValue();
			this.hasBurstPrevValue = true;
		}

		clearTimeout( this.burstResetTimer );
		this.burstResetTimer = setTimeout( () => {
			this.hasBurstPrevValue = false;
		}, HISTORY_DEBOUNCE_WAIT );

		return this.burstPrevValue;
	}

	private undoableSetContent = undoable(
		{
			do: ( { valueToSave }: { valueToSave: PropValue } ) => {
				const prevValue = this.trackBurstPrevValue();

				this.runCommand( this.getInlineEditablePropertyName(), valueToSave );

				return prevValue;
			},
			undo: ( _, prevValue ) => {
				this.runCommand( this.getInlineEditablePropertyName(), prevValue ?? null );
			},
		},
		{
			title: () => getElementLabel( this.id ),
			subtitle: () =>
				// translators: %s is the name of the property that was edited.
				__( '%s edited', 'elementor' ).replace( '%s', this.getInlineEditablePropTypeKey() ?? 'Inline editing' ),
			debounce: { wait: HISTORY_DEBOUNCE_WAIT },
		}
	);

	getInlineEditablePropTypeKey() {
		const propType = this.getInlineEditablePropType();

		if ( ! propType ) {
			return null;
		}

		if ( propType.kind === 'union' ) {
			const textKeys = [ escapedHtmlPropTypeUtil.key, htmlV3PropTypeUtil.key, stringPropTypeUtil.key ];

			for ( const key of textKeys ) {
				if ( propType.prop_types[ key ] ) {
					return key;
				}
			}

			return null;
		}

		if ( 'key' in propType && typeof propType.key === 'string' ) {
			return propType.key;
		}

		return null;
	}

	runCommand( key: string, value: PropValue | null ) {
		runCommandSync(
			'document/elements/set-settings',
			{
				container: getContainer( this.id ),
				settings: {
					[ key ]: value,
				},
			},
			{ internal: true }
		);
		runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
	}

	getExpectedTag() {
		const tagPropType = this.getTagPropType();
		const tagPropTypeUtil = getTagPropTypeUtil( tagPropType );
		const tagSettingKey = 'tag';
		const rawTagSetting = this.getSetting( tagSettingKey ) ?? null;
		const defaultTag = tagPropType?.default ?? null;

		return (
			tagPropTypeUtil.extract( rawTagSetting ) ??
			stringPropTypeUtil.extract( rawTagSetting ) ??
			tagPropTypeUtil.extract( defaultTag ) ??
			stringPropTypeUtil.extract( defaultTag ) ??
			null
		);
	}

	getTagPropType() {
		const propsSchema = getElementType( this.type )?.propsSchema;

		if ( ! propsSchema?.tag ) {
			return null;
		}

		return ( getTagPropType( propsSchema.tag ) as TagPropType ) ?? null;
	}

	renderInlineEditor() {
		if ( this.isEditingModeActive() ) {
			this.resetInlineEditorRoot();
		}

		const contentElement = this.element.children?.[ 0 ] as HTMLElement | undefined;

		if ( ! contentElement ) {
			return;
		}

		const elementClasses = contentElement.classList.toString();
		const propValue = this.getExtractedContentValue();
		const expectedTag = this.getExpectedTag();

		contentElement.innerHTML = '';
		this.editing = true;

		this.reactRoot.render(
			<CanvasInlineEditor
				elementClasses={ elementClasses }
				initialValue={ propValue }
				expectedTag={ expectedTag }
				rootElement={ this.element }
				contentElement={ contentElement }
				id={ this.id }
				setValue={ this.setContentValue.bind( this ) }
				requestDestroy={ this.unmountInlineEditor.bind( this ) }
			/>
		);
	}
}
