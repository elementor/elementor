/**
 * Returns an array of all available element types.
 *
 * @return {string[]} Array of element type strings.
 */
const getAllElementTypes = () => {
	return Object.keys( elementor.getConfig().elements );
};

/**
 * Returns whether an element type is a compound atomic element —
 * one that should be auto-wrapped in a flexbox container when dropped on the canvas,
 * consistent with atom elements (Heading, Image, etc.).
 *
 * Compound atomic elements declare `is_compound: true` in their PHP element meta.
 *
 * @param {string} elType - The element type string (e.g. 'e-tabs').
 * @return {boolean}
 */
const isCompoundAtomicType = ( elType ) => {
	return !! elementor.getConfig().elements[ elType ]?.meta?.is_compound;
};

// A composite widget's root has a plain container elType, so only its marker tells it apart from a layout container.
const isCompositeWidgetRoot = ( model ) => !! model.widget?.id;

// Layout library documents from Atomic_Widgets_Library::register_documents(); e-form is registered there but excluded here (ED-26308).
const SITE_TEMPLATE_ATOMIC_ELEMENT_TYPES = [
	'e-div-block',
	'e-flexbox',
	'e-grid',
];

/**
 * Whether an atomic element may be saved to the local template library from the context menu.
 *
 * @param {string} elType
 * @return {boolean}
 */
const canSaveAtomicElementAsSiteTemplate = ( elType ) => {
	return SITE_TEMPLATE_ATOMIC_ELEMENT_TYPES.includes( elType );
};

module.exports = {
	canSaveAtomicElementAsSiteTemplate,
	getAllElementTypes,
	isCompositeWidgetRoot,
	isCompoundAtomicType,
};
