import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { FSelect as Select } from '../index';
import { wait } from '../../_util/__tests__/helpers';

const OPTIONS = [
    { value: 'beijing', label: '北京' },
    { value: 'shanghai', label: '上海' },
    { value: 'shenzhen', label: '深圳' },
    { value: 'guangzhou', label: '广州' },
];

const triggerCls = '.fes-select-trigger';
const optionCls = '.fes-select-option';

const mountSelect = (props: Record<string, unknown> = {}) => {
    document.body.innerHTML = '';
    return mount(Select, {
        props: {
            options: OPTIONS,
            filterable: true,
            // popper 弹层默认挂 body，测试内统一 appendToContainer=false 便于 wrapper 查询
            appendToContainer: false,
            ...props,
        },
        attachTo: document.body,
    });
};

const openAndType = async (wrapper: ReturnType<typeof mountSelect>, text: string) => {
    await wrapper.find(triggerCls).trigger('click');
    await wait(80);
    const input = wrapper.find('input');
    await input.setValue(text);
    await input.trigger('input');
    await wait(80);
    return input;
};

const filterTextOf = (wrapper: ReturnType<typeof mountSelect>) => (wrapper.vm as any).filterText;
const filteredCountOf = (wrapper: ReturnType<typeof mountSelect>) => (wrapper.vm as any).filteredOptions.length;

describe('FSelect 筛选文字与选中值同步', () => {
    test('输入了筛选文字后 v-model 被外部改变：筛选文字跟着清空，选项恢复', async () => {
        const wrapper = mountSelect({ modelValue: 'beijing' });
        await nextTick();
        await wait(80);
        const input = await openAndType(wrapper, 'zzz');
        expect(filteredCountOf(wrapper)).toBe(0);

        // 外部改值（联动回填、keep-alive 页签切换会话等），不是用户在列表里选的
        await wrapper.setProps({ modelValue: 'shanghai' });
        // 与 onSelect 保持一致：等下拉收起动画结束才清
        await wait(450);

        // 搜索框（SelectTrigger）和内部 filterText（Select）必须一致
        expect(input.element.value).toBe('');
        expect(filterTextOf(wrapper)).toBe('');
        expect(filteredCountOf(wrapper)).toBe(OPTIONS.length);
        wrapper.unmount();
    });

    test('只是补全了已选项的 label（value 不变）：不清空正在输入的文字', async () => {
        // remote / 异步选项场景：已选值的 label 起初未知，搜索结果回来后才补全
        const wrapper = mountSelect({
            modelValue: 'beijing',
            options: [{ value: 'beijing', label: null }],
        });
        await nextTick();
        await wait(80);
        await openAndType(wrapper, 'zzz');

        await wrapper.setProps({ options: OPTIONS });
        await wait(450);

        expect(filterTextOf(wrapper)).toBe('zzz');
        wrapper.unmount();
    });

    test('单选选中后 400ms 内继续输入：刚输入的文字不会被迟到的清空抹掉', async () => {
        const wrapper = mountSelect();
        await nextTick();
        await wait(80);
        await openAndType(wrapper, '北');
        await wrapper.findAll(optionCls)[0].trigger('click');
        await wait(80);
        expect(wrapper.emitted('update:modelValue')![0][0]).toBe('beijing');

        const input = wrapper.find('input');
        await input.setValue('上');
        await input.trigger('input');
        await wait(450);

        expect(filterTextOf(wrapper)).toBe('上');
        wrapper.unmount();
    });

    test('多选：选中一个选项后筛选文字立即清空，之后输入的文字不会被误清', async () => {
        const wrapper = mountSelect({ multiple: true });
        await nextTick();
        await wait(80);
        await openAndType(wrapper, '北');
        await wrapper.findAll(optionCls)[0].trigger('click');
        await wait(80);
        expect(filterTextOf(wrapper)).toBe('');

        const input = wrapper.find('input');
        await input.setValue('上');
        await input.trigger('input');
        await wait(450);

        expect(filterTextOf(wrapper)).toBe('上');
        wrapper.unmount();
    });
});
