import { type V3WidgetTransformer } from '../types';
import { buttonV3Transformer } from './button';
import { containerV3Transformer } from './container';
import { headingV3Transformer } from './heading';
import { imageV3Transformer } from './image';
import { textEditorV3Transformer } from './text-editor';

const registry = new Map< string, V3WidgetTransformer >();

export const registerV3WidgetTransformer = ( transformer: V3WidgetTransformer ): void => {
	registry.set( transformer.widgetType, transformer );
};

export const getV3WidgetTransformer = ( widgetType: string ): V3WidgetTransformer | undefined => {
	return registry.get( widgetType );
};

export const unregisterV3WidgetTransformer = ( widgetType: string ): void => {
	registry.delete( widgetType );
};

const BUILT_IN_TRANSFORMERS: V3WidgetTransformer[] = [
	headingV3Transformer,
	buttonV3Transformer,
	textEditorV3Transformer,
	imageV3Transformer,
	containerV3Transformer,
];

for ( const transformer of BUILT_IN_TRANSFORMERS ) {
	registerV3WidgetTransformer( transformer );
}
