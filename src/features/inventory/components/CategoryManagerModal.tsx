import { t } from '@/shared/i18n/t';
import { createElement, useEffect, useRef, useState } from 'react';
import {
  Modal,
  Stack,
  Group,
  Text,
  TextInput,
  TagsInput,
  Button,
  Divider,
  Paper,
  Tooltip,
  ColorSwatch,
  CheckIcon,
  Skeleton,
  rem,
} from '@mantine/core';
import { IconPlus, IconTrash, IconCategory, IconEdit, IconX, IconCheck } from '@tabler/icons-react';
import { notify } from '@/shared/notify';
import {
  useCategories,
  useCategoryIcons,
  useCreateCategory,
  useUpdateCategory,
  useCreateSubcategory,
  useDeleteCategory,
  useDeleteSubcategory,
  useRenameSubcategory,
} from '../hooks/useCategories';
import { DEFAULT_CATEGORY_ICON, resolveCategoryIcon } from '../constants';
import { Category, Subcategory } from '../types';
import { TablerIconPicker } from '@/shared/components/TablerIconPicker';
import { IconAction } from '@/shared/components/drawer';
import { ProductWarrantyFields, profileProblem, toProfileInput } from '@/features/warranties';
import type { ProductWarranty } from '@/features/warranties';
import {
  ExpandableCard,
  ExpandableCardGroup,
  ExpandableCardAction,
} from '@/shared/components/ExpandableCard';
import { ApiError } from '@/shared/types/common';
import { useIsMobile } from '@/shared/hooks/useResponsive';
import { CATEGORY_COLOR_OPTIONS, colorVar } from '@/styles/colors';

export interface CategoryManagerModalProps {
  opened: boolean;
  onClose: () => void;
}

export const CategoryColorPicker = ({
  value,
  onChange,
  label = 'Color',
}: {
  value: string | null;
  onChange: (color: string) => void;
  label?: string;
}) => {
  return (
    <Stack gap={4}>
      {label && (
        <Text size="xs" fw={500} c="dimmed">
          {label}
        </Text>
      )}
      <Group gap={6}>
        {CATEGORY_COLOR_OPTIONS.map((color) => (
          <Tooltip key={color} label={color} withArrow>
            <ColorSwatch
              color={colorVar(color, 'filled')}
              size={38}
              radius="var(--mantine-radius-default)"
              style={{ cursor: 'pointer' }}
              onClick={() => onChange(color)}
            >
              {value === color && <CheckIcon size={14} color="var(--on-accent)" />}
            </ColorSwatch>
          </Tooltip>
        ))}
      </Group>
    </Stack>
  );
};

const AddSubcategoryRow = ({ categoryKey }: { categoryKey: string }) => {
  const [name, setName] = useState('');
  const createSubcategory = useCreateSubcategory();

  const handleAdd = () => {
    if (!name.trim()) return;
    createSubcategory.mutate(
      { categoryKey, name: name.trim() },
      {
        onSuccess: () => setName(''),
        onError: (err) => {
          notify.error({
            title: 'Could not add subcategory',
            message: (err as ApiError).message,
          });
        },
      }
    );
  };

  return (
    <Group gap="xs">
      <TextInput
        placeholder={t('New subcategory name')}
        size="xs"
        style={{ flex: 1 }}
        value={name}
        onChange={(e) => setName(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleAdd();
          }
        }}
      />
      <Button size="xs" variant="light" onClick={handleAdd} loading={createSubcategory.isPending}>
        {t('Add')}
      </Button>
    </Group>
  );
};

/** The one place a subcategory name is typed again: in the row itself, so nothing else opens. */
const SubcategoryNameEditor = ({
  categoryKey,
  subcategory,
  siblingNames,
  onDone,
}: {
  categoryKey: string;
  subcategory: Subcategory;
  /** Names of the other subcategories of the same category. */
  siblingNames: string[];
  onDone: () => void;
}) => {
  const isMobile = useIsMobile();
  const renameSubcategory = useRenameSubcategory();
  const inputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(subcategory.name);
  const [serverError, setServerError] = useState<string | undefined>();

  useEffect(() => {
    // The soft keyboard would cover the list on a phone, so only a computer focuses at once.
    if (isMobile) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [isMobile]);

  const trimmed = name.trim();
  const isDuplicate = siblingNames.includes(trimmed);
  const error = isDuplicate ? t('This subcategory already exists in this category.') : serverError;
  const canSave = trimmed !== '' && trimmed !== subcategory.name && !isDuplicate;
  const isSaving = renameSubcategory.isPending;

  const handleSave = () => {
    if (!canSave || isSaving) return;
    renameSubcategory.mutate(
      { categoryKey, subcategoryKey: subcategory.key, name: trimmed },
      {
        onSuccess: () => {
          onDone();
          notify.success({
            title: t('Subcategory renamed'),
            message: `${t('New name:')} ${trimmed}`,
          });
        },
        onError: (err) => {
          const apiError = err as ApiError;
          if (apiError.code === 'SUBCATEGORY_ALREADY_EXISTS') {
            setServerError(apiError.message);
          }
          notify.error({
            title: t('Could not rename subcategory'),
            message: apiError.message,
          });
        },
      }
    );
  };

  return (
    <Paper px="sm" py="xs" withBorder style={{ backgroundColor: 'var(--mantine-color-body)' }}>
      <Group gap="xs" wrap="nowrap" align="flex-start">
        <TextInput
          ref={inputRef}
          aria-label={t('Subcategory name')}
          size={isMobile ? 'md' : 'xs'}
          style={{ flex: 1, minWidth: 0 }}
          styles={{ input: { fontSize: isMobile ? rem(16) : undefined } }}
          value={name}
          error={error}
          disabled={isSaving}
          onChange={(e) => {
            setName(e.currentTarget.value);
            if (serverError) setServerError(undefined);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              if (!isSaving) onDone();
            }
          }}
        />
        <Group gap={6} wrap="nowrap">
          <IconAction
            kind="edit"
            label={t('Save name')}
            icon={<IconCheck size={16} />}
            onClick={handleSave}
            loading={isSaving}
            disabled={!canSave}
          />
          <IconAction
            kind="neutral"
            label={t('Cancel')}
            icon={<IconX size={16} />}
            onClick={onDone}
            disabled={isSaving}
          />
        </Group>
      </Group>
    </Paper>
  );
};

const SubcategoryRow = ({
  categoryKey,
  subcategory,
  siblingNames,
  isRenaming,
  onStartRenaming,
  onStopRenaming,
  onDelete,
}: {
  categoryKey: string;
  subcategory: Subcategory;
  siblingNames: string[];
  isRenaming: boolean;
  onStartRenaming: () => void;
  onStopRenaming: () => void;
  onDelete: () => void;
}) => {
  if (isRenaming) {
    return (
      <SubcategoryNameEditor
        categoryKey={categoryKey}
        subcategory={subcategory}
        siblingNames={siblingNames}
        onDone={onStopRenaming}
      />
    );
  }
  return (
    <Paper
      px="sm"
      py="xs"
      withBorder
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 'var(--mantine-spacing-xs)',
        backgroundColor: 'var(--mantine-color-default-hover)',
      }}
    >
      <Text size="xs" fw={500} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        {subcategory.name}
      </Text>
      <Group gap={6} wrap="nowrap">
        <IconAction
          kind="edit"
          label={t('Rename subcategory')}
          icon={<IconEdit size={16} />}
          onClick={onStartRenaming}
        />
        <IconAction
          kind="danger"
          label={t('Delete subcategory')}
          icon={<IconTrash size={16} />}
          onClick={onDelete}
        />
      </Group>
    </Paper>
  );
};

const CategoryItem = ({
  category,
  renamingKey,
  onRenamingChange,
  onDeleteCategory,
  onDeleteSubcategory,
  onExpandCategory,
}: {
  category: Category;
  /** Key of the subcategory whose name is being typed, across the whole window. */
  renamingKey: string | null;
  onRenamingChange: (subcategoryKey: string | null) => void;
  onDeleteCategory: (categoryKey: string) => void;
  onDeleteSubcategory: (categoryKey: string, subcategoryKey: string) => void;
  onExpandCategory: (categoryKey: string) => void;
}) => {
  const iconMap = useCategoryIcons();
  const updateCategory = useUpdateCategory();

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState(category.name);
  const [editIcon, setEditIcon] = useState<string | null>(category.icon);
  const [editColor, setEditColor] = useState<string>(category.color);
  const [editNameError, setEditNameError] = useState<string | undefined>();
  const [editWarranty, setEditWarranty] = useState<ProductWarranty>(
    category.warrantyTemplate === undefined
      ? { coverage: { kind: 'none' } }
      : category.warrantyTemplate
  );
  const [warrantyTried, setWarrantyTried] = useState(false);

  const catIconEl = createElement(resolveCategoryIcon(iconMap, category.icon), { size: 20 });

  const startEditing = () => {
    setEditName(category.name);
    setEditIcon(category.icon);
    setEditColor(category.color);
    setEditNameError(undefined);
    setEditWarranty(
      category.warrantyTemplate === undefined
        ? { coverage: { kind: 'none' } }
        : {
            ...category.warrantyTemplate,
            warrantyType:
              category.warrantyTemplate.coverage.kind === 'none'
                ? undefined
                : (category.warrantyTemplate.warrantyType ?? 'shop'),
          }
    );
    setWarrantyTried(false);
    setIsEditing(true);
    onExpandCategory(category.key);
  };

  const handleSaveEdit = () => {
    if (!editName.trim() || !editIcon || !editColor) return;
    setWarrantyTried(true);
    if (profileProblem(editWarranty) !== null) return;
    updateCategory.mutate(
      {
        categoryKey: category.key,
        updates: {
          name: editName.trim(),
          icon: editIcon,
          color: editColor,
          // Coverage "none" removes the template.
          warrantyTemplate: toProfileInput(editWarranty),
        },
      },
      {
        onSuccess: () => {
          setIsEditing(false);
          notify.success({
            title: 'Category Updated',
            message: `Saved changes to ${editName.trim()}`,
          });
        },
        onError: (err) => {
          const apiError = err as ApiError;
          if (apiError.code === 'CATEGORY_ALREADY_EXISTS') {
            setEditNameError(apiError.message);
          }
          notify.error({
            title: 'Could not update category',
            message: apiError.message,
          });
        },
      }
    );
  };

  return (
    <ExpandableCard
      value={category.key}
      color={category.color}
      icon={catIconEl}
      title={category.name}
      subtitle={
        category.subcategories.length === 0
          ? 'No subcategories'
          : `${category.subcategories.length} subcategor${category.subcategories.length === 1 ? 'y' : 'ies'}`
      }
      tooltip={{
        title: category.name,
        content: 'Press this card to view and manage sub-categories.',
        shortcut: 'Click to view',
        icon: catIconEl,
        color: category.color,
        badge:
          category.subcategories.length === 0
            ? 'No subcategories'
            : `${category.subcategories.length} subcategor${category.subcategories.length === 1 ? 'y' : 'ies'}`,
      }}
      actions={
        <>
          <ExpandableCardAction
            icon={<IconEdit size={16} />}
            tooltip="Edit category"
            color="brand"
            onClick={startEditing}
          />
          <ExpandableCardAction
            icon={<IconTrash size={16} />}
            tooltip="Delete category"
            color="error"
            onClick={() => onDeleteCategory(category.key)}
          />
        </>
      }
    >
      <Stack gap="sm" pt="xs">
        {isEditing && (
          <Paper p="sm" withBorder style={{ backgroundColor: 'var(--mantine-color-body)' }}>
            <Stack gap="xs">
              <Text size="xs" fw={600} c="dimmed">
                {t('Edit Category Details')}
              </Text>
              <TextInput
                label={t('Category name')}
                required
                size="xs"
                value={editName}
                onChange={(e) => {
                  setEditName(e.currentTarget.value);
                  if (editNameError) setEditNameError(undefined);
                }}
                error={editNameError}
              />
              <Group align="flex-end" gap="md">
                <TablerIconPicker
                  value={editIcon}
                  onChange={setEditIcon}
                  fallbackIcon={DEFAULT_CATEGORY_ICON}
                  color={editColor}
                />
                <CategoryColorPicker value={editColor} onChange={setEditColor} />
              </Group>
              <Text size="xs" fw={600} c="dimmed" mt="xs">
                {t('Warranty for new products in this category')}
              </Text>
              <ProductWarrantyFields
                value={editWarranty}
                onChange={setEditWarranty}
                error={warrantyTried ? profileProblem(editWarranty) : null}
              />
              <Group justify="flex-end" gap="xs" mt="xs">
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<IconX size={14} />}
                  onClick={() => setIsEditing(false)}
                >
                  {t('Cancel')}
                </Button>
                <Button
                  size="xs"
                  leftSection={<IconCheck size={14} />}
                  onClick={handleSaveEdit}
                  loading={updateCategory.isPending}
                  disabled={!editName.trim() || !editIcon || !editColor}
                >
                  {t('Save Changes')}
                </Button>
              </Group>
            </Stack>
          </Paper>
        )}

        <Stack gap={6}>
          <Text size="xs" fw={600} c="dimmed">
            {t('Subcategories')}
          </Text>
          {category.subcategories.map((sub) => (
            <SubcategoryRow
              key={sub.key}
              categoryKey={category.key}
              subcategory={sub}
              siblingNames={category.subcategories
                .filter((other) => other.key !== sub.key)
                .map((other) => other.name)}
              isRenaming={renamingKey === sub.key}
              onStartRenaming={() => onRenamingChange(sub.key)}
              onStopRenaming={() => onRenamingChange(null)}
              onDelete={() => onDeleteSubcategory(category.key, sub.key)}
            />
          ))}
          <AddSubcategoryRow categoryKey={category.key} />
        </Stack>
      </Stack>
    </ExpandableCard>
  );
};

export const CategoryManagerModal = ({ opened, onClose }: CategoryManagerModalProps) => {
  const isMobile = useIsMobile();
  const { data: categories, isLoading } = useCategories();
  const createCategory = useCreateCategory();
  const deleteCategory = useDeleteCategory();
  const deleteSubcategory = useDeleteSubcategory();

  const [newName, setNewName] = useState('');
  const [newIcon, setNewIcon] = useState<string | null>('Package');
  const [newColor, setNewColor] = useState<string>(CATEGORY_COLOR_OPTIONS[0]);
  const [newSubcategories, setNewSubcategories] = useState<string[]>([]);
  const [newNameError, setNewNameError] = useState<string | undefined>();

  const [expandedValues, setExpandedValues] = useState<string[]>([]);
  const [renamingKey, setRenamingKey] = useState<string | null>(null);

  // Escape closes every Mantine modal, so while a name is being typed it must only cancel that
  // edit. A subcategory removed on another computer meanwhile must not leave Escape switched off.
  const isRenaming = categories.some((category) =>
    category.subcategories.some((sub) => sub.key === renamingKey)
  );

  const handleClose = () => {
    setRenamingKey(null);
    onClose();
  };

  const handleExpandCategory = (key: string) => {
    setExpandedValues((prev) => (prev.includes(key) ? prev : [...prev, key]));
  };

  const handleCreateCategory = () => {
    if (!newName.trim() || !newIcon || !newColor) return;
    createCategory.mutate(
      { name: newName.trim(), icon: newIcon, color: newColor, subcategories: newSubcategories },
      {
        onSuccess: () => {
          setNewName('');
          setNewSubcategories([]);
          setNewNameError(undefined);
          notify.success({
            title: 'Category Created',
            message: `${newName.trim()} added to the catalog`,
          });
        },
        onError: (err) => {
          const apiError = err as ApiError;
          if (apiError.code === 'CATEGORY_ALREADY_EXISTS') {
            setNewNameError(apiError.message);
          }
          notify.error({
            title: 'Could not create category',
            message: apiError.message,
          });
        },
      }
    );
  };

  const handleDeleteCategory = (categoryKey: string) => {
    deleteCategory.mutate(
      { categoryKey },
      {
        onError: (err) => {
          notify.error({
            title: 'Could not delete category',
            message: (err as ApiError).message,
          });
        },
      }
    );
  };

  const handleDeleteSubcategory = (categoryKey: string, subcategoryKey: string) => {
    deleteSubcategory.mutate(
      { categoryKey, subcategoryKey },
      {
        onError: (err) => {
          notify.error({
            title: 'Could not delete subcategory',
            message: (err as ApiError).message,
          });
        },
      }
    );
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      closeOnEscape={!isRenaming}
      title={
        <Text fw={700} size="lg">
          {t('Manage Categories')}
        </Text>
      }
      size="lg"
      centered
      fullScreen={isMobile}
    >
      <Stack gap="md">
        <Paper p="sm" withBorder>
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="xs">
            {t('Add New Category')}
          </Text>
          <Stack gap="xs">
            <TextInput
              label={t('Category name')}
              required
              value={newName}
              onChange={(e) => {
                setNewName(e.currentTarget.value);
                if (newNameError) setNewNameError(undefined);
              }}
              error={newNameError}
            />
            <Group align="flex-end" gap="lg">
              <TablerIconPicker
                value={newIcon}
                onChange={setNewIcon}
                fallbackIcon={DEFAULT_CATEGORY_ICON}
                color={newColor}
              />
              <CategoryColorPicker value={newColor} onChange={setNewColor} />
            </Group>
            <TagsInput
              placeholder={t('Initial subcategories (press Enter after each)')}
              value={newSubcategories}
              onChange={setNewSubcategories}
            />
            <Group justify="flex-end">
              <Button
                size="sm"
                leftSection={<IconPlus size={14} />}
                onClick={handleCreateCategory}
                loading={createCategory.isPending}
                disabled={!newName.trim()}
              >
                {t('Add Category')}
              </Button>
            </Group>
          </Stack>
        </Paper>

        <Divider label={t('Existing Categories')} labelPosition="center" />

        {isLoading ? (
          <Stack gap="xs">
            <Skeleton height={44} radius="var(--mantine-radius-default)" />
            <Skeleton height={44} radius="var(--mantine-radius-default)" />
            <Skeleton height={44} radius="var(--mantine-radius-default)" />
          </Stack>
        ) : (
          <ExpandableCardGroup value={expandedValues} onChange={setExpandedValues} multiple>
            {categories.map((cat) => (
              <CategoryItem
                key={cat.key}
                category={cat}
                renamingKey={renamingKey}
                onRenamingChange={setRenamingKey}
                onDeleteCategory={handleDeleteCategory}
                onDeleteSubcategory={handleDeleteSubcategory}
                onExpandCategory={handleExpandCategory}
              />
            ))}
            {categories.length === 0 && (
              <Text size="sm" c="dimmed" ta="center" py="md">
                <IconCategory size={16} style={{ verticalAlign: 'middle', marginRight: rem(6) }} />

                {t('No categories yet — add one above.')}
              </Text>
            )}
          </ExpandableCardGroup>
        )}

        <Group justify="flex-end">
          <Button variant="default" onClick={handleClose}>
            {t('Close')}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
};
