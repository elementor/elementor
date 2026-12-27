export { BREAKPOINTS_SCHEMA_URI, BREAKPOINTS_SCHEMA_FULL_URI } from './mcp/resources/breakpoints-resource';
export {
	convertCssToAtomic,
	convertStyleBlocksToAtomic,
	type CssConversionResult,
	type StyleBlock,
	type StyleDeclarations,
} from './mcp/utils/convert-css-to-atomic';

export { init } from './init';
export { isAtomicWidget } from './utils/command-utils';

export {
	createTemplatedElementView,
	type CreateTemplatedElementTypeOptions,
} from './legacy/create-templated-element-type';
export {
	canBeNestedTemplated,
	createNestedTemplatedElementType,
	createNestedTemplatedElementView,
	type CreateNestedTemplatedElementTypeOptions,
	type NestedTemplatedElementConfig,
} from './legacy/create-nested-templated-element-type';
export { registerElementType, registerModelExtensions } from './legacy/init-legacy-views';
export {
	type ElementHandlerSettings,
	type ElementRenderClassesResolver,
	type ElementRenderContext,
	type ElementRenderContextResolver,
	registerElementRenderClassesResolver,
	registerElementRenderContextResolver,
} from './legacy/element-render-context';
export {
	type ElementPlaceholderResolver,
	getElementPlaceholder,
	registerElementPlaceholderResolver,
} from './legacy/element-placeholder';
export { waitForChildrenToComplete } from './legacy/twig-rendering-utils';
export * from './legacy/types';
export { createPropsResolver, type PropsResolver } from './renderers/create-props-resolver';
export { settingsTransformersRegistry } from './settings-transformers-registry';
export { styleTransformersRegistry } from './style-transformers-registry';
export { endDragElementFromPanel, startDragElementFromPanel } from './sync/drag-element-from-panel';
export { highlightElement } from './sync/highlight-element';
export { GLOBAL_STYLES_IMPORTED_EVENT, type ImportedGlobalStylesPayload } from './sync/global-styles-imported-event';
export { DOCUMENT_STRUCTURE_URI, initDocumentStructureResource } from './mcp/resources/document-structure-resource';
export {
	initWidgetsSchemaResource,
	WIDGET_SCHEMA_URI,
	WIDGET_SCHEMA_FULL_URI,
} from './mcp/resources/widgets-schema-resource';
export * from './legacy/types';
export { SpotlightBackdrop } from './components/spotlight-backdrop';
export { createTransformer } from './transformers/create-transformer';
export { formatGridTrackRepeat, isGridTrackProperty } from './transformers/styles/grid-track-renderer';
export {
	createTransformersRegistry,
	stylesInheritanceTransformersRegistry,
} from './transformers/create-transformers-registry';
export { type AnyTransformer, type TransformerOptions } from './transformers/types';
export { UnknownStyleTypeError, UnknownStyleStateError } from './renderers/errors';
export { useCanvasDocument } from './hooks/use-canvas-document';
export { useEscapeOnCanvas } from './hooks/use-escape-on-canvas';
export { doAfterRender } from './utils/after-render';
export { ELEMENT_ADDED_EVENT, type ElementAddedEvent } from './sync/element-added-event';
export { type FieldFocusRequest, registerFieldFocusHandler } from './structure-lock/field-focus-request';
export {
	registerStructureLockInlineEditingGuard,
	type StructureLockInlineEditingGuard,
} from './structure-lock/inline-editing-gate';
export { registerStructureLockBypassOrigin } from './structure-lock/init-locked-insertion';
export { StructureLockToggle } from './structure-lock/structure-lock-toggle';
export { type LockToggleSource } from './structure-lock/track-lock-change';
export { isStructureLockUiVisible, registerStructureLockUi } from './structure-lock/ui-gate';
