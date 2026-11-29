-- Интегритет на документите по чл. 52о (Приложение № 29, т. 2 към Наредба Н-18):
-- издаден документ не може да се изтрива, а данните му не могат да се променят.
-- Позволено е само отбелязването на изпращането по имейл (data.emailedAt).
create or replace function public.sale_docs_protect() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Документите по чл. 52о не могат да се изтриват.';
  end if;
  if new.id is distinct from old.id
     or new.doc_no is distinct from old.doc_no
     or new.created_at is distinct from old.created_at
     or (new.data - 'emailedAt') is distinct from (old.data - 'emailedAt') then
    raise exception 'Документите по чл. 52о не могат да се променят (позволено е само emailedAt).';
  end if;
  return new;
end $$;

drop trigger if exists sale_docs_protect on public.sale_docs;
create trigger sale_docs_protect before update or delete on public.sale_docs
  for each row execute function public.sale_docs_protect();

create or replace function public.sale_docs_no_truncate() returns trigger
language plpgsql set search_path = public as $$ begin raise exception 'Документите по чл. 52о не могат да се изтриват.'; end $$;
drop trigger if exists sale_docs_no_truncate on public.sale_docs;
create trigger sale_docs_no_truncate before truncate on public.sale_docs
  for each statement execute function public.sale_docs_no_truncate();
